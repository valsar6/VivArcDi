import { join } from 'node:path';
import { RUN_FAILURE } from '../live/LiveRun.js';
import type { CheckResult } from '../live/Report.js';
import type { PackageEntry } from '../watch/AptIndex.js';
import { watchLiveArgs } from '../watch/LiveArgs.js';
import { runName } from './LabPlan.js';
import type { LabJobPlan, LabPlan, RunOutcome, Stage } from './LabPlan.js';

export interface LabJobParts {
  fetchPackage(entry: PackageEntry, folder: string, signal: AbortSignal): Promise<string>;
  runLive(args: string[], signal: AbortSignal): Promise<void>;
  readReport(): Promise<{ results: CheckResult[] } | null>;
  saveRun(position: number, outcome: RunOutcome): Promise<void>;
  output(key: string, value: string): Promise<void>;
  workDir: string;
}

export const LAB_TIME_LIMIT_MINUTES = 24;

const MS_PER_MINUTE = 60_000;
const LIMIT_DETAIL = `stopped at the time limit of ${LAB_TIME_LIMIT_MINUTES} min`;
const NO_REPORT = 'no report was written';

type Ending = Pick<RunOutcome, 'finished' | 'stage' | 'detail' | 'results'>;

const stopped = (stage: Stage, detail: string): Ending => ({ finished: false, stage, detail, results: [] });
const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

function ending(report: { results: CheckResult[] } | null): Ending {
  if (report === null) {
    return stopped('live run', NO_REPORT);
  }
  const failure = report.results.find((result) => result.name === RUN_FAILURE);
  return failure === undefined ? { finished: true, stage: null, detail: '', results: report.results } : stopped('live run', failure.detail);
}

export class LabJob {
  #parts: LabJobParts;
  #now: () => number;

  /**
   * One lab job of the plan: downloads the planned Vivaldi once, then runs `npm run live` once per run of
   * the job, each in a new lab, and saves each run apart (spec 106, FR-5, FR-7, FR-12, FR-14).
   *
   * @param parts The steps; fakes in tests.
   * @param now The clock, in milliseconds.
   */
  constructor(parts: LabJobParts, now: () => number = Date.now) {
    this.#parts = parts;
    this.#now = now;
  }

  /**
   * @param plan The plan of the workflow run.
   * @param jobId The id of the job to run, e.g. `ref-selection`.
   * @returns One outcome per run of the job, in order; the job does not fail when scenarios fail.
   * @throws {Error} When the plan has no such job, or when saving a run fails.
   */
  public async run(plan: LabPlan, jobId: string): Promise<RunOutcome[]> {
    const job = plan.jobs.find((item) => item.id === jobId);
    if (job === undefined) {
      throw new Error(`The lab plan has no job "${jobId}"`);
    }
    const deadline = this.#now() + LAB_TIME_LIMIT_MINUTES * MS_PER_MINUTE;
    const limit = new AbortController();
    const timer = setTimeout(() => limit.abort(), deadline - this.#now());
    try {
      return await this.#runs(plan, job, deadline, limit.signal);
    } finally {
      clearTimeout(timer);
    }
  }

  async #runs(plan: LabPlan, job: LabJobPlan, deadline: number, signal: AbortSignal): Promise<RunOutcome[]> {
    let root: string | null = null;
    let failure: Ending | null = null;
    try {
      root = await this.#parts.fetchPackage(plan.vivaldi, join(this.#parts.workDir, 'vivaldi'), signal);
    } catch (error) {
      failure = stopped('download', messageOf(error));
    }
    const outcomes: RunOutcome[] = [];
    for (const [index, run] of job.runs.entries()) {
      const end = failure ?? (await this.#live(plan, job, root ?? '', { deadline, signal }));
      const outcome: RunOutcome = { name: runName(plan, job, run), side: job.side, kind: job.kind, run, commit: job.commit, ...end };
      await this.#parts.saveRun(index + 1, outcome);
      await this.#parts.output(`name${index + 1}`, outcome.name);
      outcomes.push(outcome);
      failure ??= end.stage === 'time limit' ? stopped('not started', LIMIT_DETAIL) : null;
    }
    return outcomes;
  }

  async #live(plan: LabPlan, job: LabJobPlan, root: string, limit: { deadline: number; signal: AbortSignal }): Promise<Ending> {
    if (this.#late(limit)) {
      return stopped('not started', LIMIT_DETAIL);
    }
    const args = [...watchLiveArgs(plan.channel, root, plan.vivaldiVersion), ...job.only.flatMap((entry) => ['--only', entry])];
    let thrown: string | null = null;
    try {
      await this.#parts.runLive(args, limit.signal);
    } catch (error) {
      thrown = messageOf(error);
    }
    if (this.#late(limit)) {
      return stopped('time limit', LIMIT_DETAIL);
    }
    const end = ending(await this.#parts.readReport());
    return thrown !== null && end.detail === NO_REPORT ? stopped('live run', thrown) : end;
  }

  #late({ deadline, signal }: { deadline: number; signal: AbortSignal }): boolean {
    return signal.aborted || this.#now() >= deadline;
  }
}
