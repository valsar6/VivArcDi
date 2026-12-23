import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { outcomesIn } from '../lab/LabCommands.js';
import type { RunOutcome } from '../lab/LabPlan.js';
import type { CommandRunner } from './CommandRunner.js';
import type { GhApi } from './GhApi.js';
import { LAB_WORKFLOW, VERIFY_POLL_SECONDS, VERIFY_TIME_LIMIT_MINUTES } from './Verification.js';
import type { LabRequest, LabRunResult, VerificationLab } from './VerificationTypes.js';

const MS_PER_SECOND = 1000;
const SECONDS_PER_MINUTE = 60;
const POLL_MS = VERIFY_POLL_SECONDS * MS_PER_SECOND;
const LIMIT_MS = VERIFY_TIME_LIMIT_MINUTES * SECONDS_PER_MINUTE * MS_PER_SECOND;
const WORKFLOW_REF = 'main';
const PLAN_JOB = 'setup';

export interface Clock {
  now(): number;
  sleep(milliseconds: number): Promise<void>;
}

const SYSTEM_CLOCK: Clock = { now: Date.now, sleep: (milliseconds) => delay(milliseconds) };

interface Run {
  status: string;
  conclusion: string | null;
}

function inputsOf({ ref, channel, version, only, repeat, full, compare }: LabRequest): Record<string, string> {
  return { ref, channel, version, only: only.join(';'), repeat: String(repeat), full: String(full), compare: String(compare) };
}

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

export class GhVerificationLab implements VerificationLab {
  #api: GhApi;
  #run: CommandRunner;
  #cacheDir: string;
  #clock: Clock;

  /**
   * One run of the `live-lab` workflow of `main`, waited for and read back.
   *
   * @param api The repository.
   * @param run Runs `gh`; a fake in tests.
   * @param cacheDir Where the artifacts of the run are downloaded, then removed.
   * @param clock The time and the pause between two polls.
   */
  constructor(api: GhApi, run: CommandRunner, cacheDir: string, clock: Clock = SYSTEM_CLOCK) {
    this.#api = api;
    this.#run = run;
    this.#cacheDir = cacheDir;
    this.#clock = clock;
  }

  public async run(request: LabRequest): Promise<LabRunResult> {
    let url: string | undefined;
    try {
      const id = await this.#dispatch(request);
      url = `https://github.com/${this.#api.repository}/actions/runs/${id}`;
      return await this.#result(id, url);
    } catch (error) {
      return { state: 'failed', detail: messageOf(error), ...(url === undefined ? {} : { url }) };
    }
  }

  async #dispatch(request: LabRequest): Promise<number> {
    const body = { ref: WORKFLOW_REF, return_run_details: true, inputs: inputsOf(request) };
    const reply = await this.#api.send('POST', `actions/workflows/${LAB_WORKFLOW}/dispatches`, body);
    const id = reply === '' ? undefined : (JSON.parse(reply) as { workflow_run_id?: number }).workflow_run_id;
    if (id === undefined || !Number.isSafeInteger(id)) {
      throw new Error('GitHub did not name the dispatched run');
    }
    return id;
  }

  async #result(id: number, url: string): Promise<LabRunResult> {
    const run = await this.#completed(id);
    if (run === null) {
      return { state: 'timeout', detail: `the run did not finish in ${VERIFY_TIME_LIMIT_MINUTES} min`, url };
    }
    if (run.conclusion !== 'success') {
      return this.#unsuccessful(id, url, run.conclusion);
    }
    const outcomes = await this.#download(id).catch(() => []);
    return outcomes.length > 0 && outcomes.every((outcome) => Array.isArray(outcome.results))
      ? { state: 'finished', url, outcomes }
      : { state: 'no result', detail: 'the run saved no readable outcome', url };
  }

  async #completed(id: number): Promise<Run | null> {
    const deadline = this.#clock.now() + LIMIT_MS;
    for (;;) {
      const run = await this.#api.get<Run>(`actions/runs/${id}`);
      if (run.status === 'completed') {
        return run;
      }
      if (this.#clock.now() >= deadline) {
        return null;
      }
      await this.#clock.sleep(POLL_MS);
    }
  }

  async #unsuccessful(id: number, url: string, conclusion: string | null): Promise<LabRunResult> {
    const { jobs } = await this.#api.get<{ jobs: Array<{ name: string; conclusion: string | null }> }>(`actions/runs/${id}/jobs`);
    const refused = jobs.some((job) => job.name === PLAN_JOB && job.conclusion === 'failure');
    return refused
      ? { state: 'refused', detail: 'the lab plan refused the request', url }
      : { state: 'failed', detail: `the workflow ended with ${conclusion ?? 'no conclusion'}`, url };
  }

  async #download(id: number): Promise<RunOutcome[]> {
    const into = join(this.#cacheDir, `run-${id}`);
    await rm(into, { recursive: true, force: true });
    const repository = this.#api.repository;
    try {
      await this.#run('gh', ['run', 'download', String(id), '--repo', repository, '--pattern', 'lab-ref-*', '--dir', into]);
      return await outcomesIn(into);
    } finally {
      await rm(into, { recursive: true, force: true });
    }
  }
}
