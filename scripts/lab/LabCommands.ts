import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { LabGate } from './LabGate.js';
import { LabInputError, LabInputs } from './LabInputs.js';
import type { LabPlan, RunOutcome, Side } from './LabPlan.js';
import { LabPlanner } from './LabPlanner.js';
import type { LabSources } from './LabPlanner.js';
import { LabTable } from './LabTable.js';

export interface LabIo {
  output(key: string, value: string): Promise<void>;
  summary(markdown: string): Promise<void>;
  error(line: string): void;
}

export interface SummaryFiles {
  runs: string;
  out: string;
  mainNeeded: boolean;
  runUrl: string;
}

export type LabEnvironment = Readonly<Record<string, string | undefined>>;

const SHORT_SHA = 8;

function matrix(plan: LabPlan, side: Side): string {
  const include = plan.jobs.filter((job) => job.side === side).map(({ id, commit }) => ({ id, side, commit }));
  return JSON.stringify({ include });
}

function planSummary(plan: LabPlan): string {
  const jobs = plan.jobs.map((job) => `- ${job.id}: runs ${job.runs.join(', ')} on ${job.commit.slice(0, SHORT_SHA)}`);
  return [`### Lab plan: ${plan.ref}, Vivaldi ${plan.channel} ${plan.vivaldiVersion}`, '', ...jobs, ''].join('\n');
}

/**
 * @param runs A folder of downloaded run artifacts.
 * @returns Every `outcome.json` found under it.
 */
export async function outcomesIn(runs: string): Promise<RunOutcome[]> {
  async function outcomeFiles(folder: string): Promise<string[]> {
    const entries = await readdir(folder, { withFileTypes: true }).catch(() => []);
    const paths = await Promise.all(entries.map(async (entry) => {
      const path = join(folder, entry.name);
      if (entry.isDirectory()) {
        return outcomeFiles(path);
      }
      return entry.isFile() && entry.name === 'outcome.json' ? [path] : [];
    }));
    return paths.flat();
  }
  const texts = await Promise.all((await outcomeFiles(runs)).map((path) => readFile(path, 'utf8')));
  return texts.filter((text) => text !== null).map((text) => JSON.parse(text) as RunOutcome);
}

export class LabCommands {
  #planner: LabPlanner;
  #io: LabIo;

  /**
   * The commands of `npm run lab` that the `live-lab` workflow runs (spec 106).
   *
   * @param sources The commits, changed files, scenarios and Vivaldi build.
   * @param io Where step outputs, the job summary and workflow errors go.
   */
  constructor(sources: LabSources, io: LabIo) {
    this.#planner = new LabPlanner(sources);
    this.#io = io;
  }

  /**
   * Plans the run of a dispatch or of a pull request event.
   *
   * @param env `LAB_EVENT`, the `LAB_*` inputs of a dispatch or `LAB_PR`, `LAB_HEAD` and `LAB_HEAD_REF` of a
   * pull request.
   * @returns 0 after writing `plan`, `matrix_ref`, `matrix_main`, `depends` and `compare`; 1 after printing
   * one workflow error per wrong input.
   */
  public async plan(env: LabEnvironment): Promise<number> {
    let plan: LabPlan;
    try {
      plan = await this.#plan(env);
    } catch (error) {
      if (!(error instanceof LabInputError)) {
        throw error;
      }
      error.message.split('\n').forEach((line) => this.#io.error(`::error title=live-lab::${line}`));
      return 1;
    }
    await this.#io.output('plan', JSON.stringify(plan));
    await this.#io.output('matrix_ref', matrix(plan, 'ref'));
    await this.#io.output('matrix_main', matrix(plan, 'main'));
    await this.#io.output('depends', plan.vivaldi.depends);
    await this.#io.output('compare', String(plan.compare));
    await this.#io.summary(planSummary(plan));
    return 0;
  }

  /**
   * @param plan The plan of the workflow run.
   * @param runs The folder holding one folder per downloaded `ref` artifact.
   * @returns 0 after writing `main-needed`.
   */
  public async gate(plan: LabPlan, runs: string): Promise<number> {
    const refOutcomes = (await outcomesIn(runs)).filter((outcome) => outcome.side === 'ref');
    await this.#io.output('main-needed', String(LabGate.mainNeeded(plan, refOutcomes)));
    return 0;
  }

  /**
   * @param plan The plan of the workflow run.
   * @param files The folder of downloaded artifacts, the Markdown file to write, whether `main` was needed
   * and the page of the run.
   * @returns 0 after writing the table to the file and to the job summary.
   */
  public async summary(plan: LabPlan, files: SummaryFiles): Promise<number> {
    const markdown = LabTable.render(plan, await outcomesIn(files.runs), files.runUrl, files.mainNeeded);
    await mkdir(dirname(files.out), { recursive: true });
    await writeFile(files.out, markdown);
    await this.#io.summary(markdown);
    return 0;
  }

  async #plan(env: LabEnvironment): Promise<LabPlan> {
    const event = env['LAB_EVENT'];
    if (event === 'pull_request') {
      return this.#planner.forPullRequest({ number: Number(env['LAB_PR']), head: env['LAB_HEAD'] ?? '', headRef: env['LAB_HEAD_REF'] ?? '' });
    }
    if (event !== 'workflow_dispatch') {
      throw new Error(`The lab plans a workflow_dispatch or a pull_request, not "${event ?? ''}"`);
    }
    const raw = {
      ref: env['LAB_REF'], channel: env['LAB_CHANNEL'], version: env['LAB_VERSION'], only: env['LAB_ONLY'],
      repeat: env['LAB_REPEAT'], full: env['LAB_FULL'], compare: env['LAB_COMPARE'],
    };
    return this.#planner.forDispatch(LabInputs.parse(raw));
  }
}
