import { ScenarioCatalog } from '../live/scenarios/ScenarioCatalog.js';
import type { PackageEntry } from '../watch/AptIndex.js';
import { upstreamVersion } from '../watch/DebianVersion.js';
import type { Channel } from '../watch/IssueText.js';
import { LabInputError } from './LabInputs.js';
import type { LabInputValues } from './LabInputs.js';
import type { LabJobPlan, LabPlan, Side } from './LabPlan.js';
import { TouchedSpecs } from './TouchedSpecs.js';
import type { ScenarioSource } from './TouchedSpecs.js';

export const PULL_REQUEST_REPEAT = 5;

export interface LabSources {
  resolve(ref: string): string | null;
  mainCommit(): string;
  changedFiles(head: string): string[];
  scenarios(commit: string): Promise<ScenarioSource[]>;
  helpers(commit: string): Promise<Map<string, string>>;
  vivaldi(channel: Channel, version: string | null): Promise<PackageEntry>;
}

export interface PullRequestEvent {
  number: number;
  head: string;
  headRef: string;
}

type Request = Omit<LabPlan, 'mainCommit' | 'vivaldi' | 'vivaldiVersion' | 'jobs'>;

const PULL_REQUEST_CHANNEL: Channel = 'stable';

function numbers(count: number): number[] {
  return Array.from({ length: count }, (_, index) => index + 1);
}

function jobsOf(request: Request, side: Side, commit: string): LabJobPlan[] {
  const job = (id: string, runs: number[], only: string[]): LabJobPlan => ({
    id: `${side}-${id}`, side, commit, kind: id === 'selection' ? 'selection' : 'full', only, runs,
  });
  const fullJob = (run: number): LabJobPlan => job(`full-${run}`, [run], []);
  if (request.selection.length === 0) {
    return request.trigger === 'dispatch' ? numbers(request.repeat).map(fullJob) : [fullJob(1)];
  }
  const selection = job('selection', numbers(request.repeat), request.selection);
  return request.full ? [selection, fullJob(1)] : [selection];
}

export class LabPlanner {
  #sources: LabSources;

  /**
   * Turns the inputs of a dispatch, or a pull request event, into the runs of the lab workflow (spec 106).
   *
   * @param sources The commits, changed files, scenarios and Vivaldi build; `git` and the network in CI.
   */
  constructor(sources: LabSources) {
    this.#sources = sources;
  }

  /**
   * Checks the ref and the selection before anything is downloaded, then plans the runs.
   *
   * @param inputs The checked inputs of the dispatch.
   * @returns The plan.
   * @throws {LabInputError} When the ref does not resolve or a selection entry matches no scenario.
   */
  public async forDispatch(inputs: LabInputValues): Promise<LabPlan> {
    const refCommit = this.#sources.resolve(inputs.ref);
    if (refCommit === null) {
      throw new LabInputError(`Input "ref" does not name a branch, tag or commit of this repository: "${inputs.ref}".`);
    }
    if (inputs.only.length > 0) {
      const unknown = ScenarioCatalog.unmatched(await this.#sources.scenarios(refCommit), inputs.only);
      if (unknown.length > 0) {
        const lines = unknown.map((entry) => `Input "only": no scenario of ${inputs.ref} is named or numbered "${entry}".`);
        throw new LabInputError(lines.join('\n'));
      }
    }
    const { ref, channel, version, only: selection, repeat, full, compare } = inputs;
    return this.#plan({ trigger: 'dispatch', ref, refCommit, channel, selection, repeat, full, compare, pullRequest: null }, version);
  }

  /**
   * Plans a pull request run: the scenarios of the touched specs five times, the full catalog once, and the
   * same on `main`.
   *
   * @param event The number, head commit and head branch of the pull request.
   * @returns The plan.
   */
  public async forPullRequest(event: PullRequestEvent): Promise<LabPlan> {
    const scenarios = await this.#sources.scenarios(event.head);
    const touched = TouchedSpecs.of(this.#sources.changedFiles(event.head), scenarios, await this.#sources.helpers(event.head));
    const selection = touched.filter((spec) => scenarios.some((scenario) => scenario.spec === spec));
    return this.#plan({
      trigger: 'pull request', ref: event.headRef, refCommit: event.head, channel: PULL_REQUEST_CHANNEL,
      selection, repeat: PULL_REQUEST_REPEAT, full: true, compare: true, pullRequest: event.number,
    });
  }

  async #plan(request: Request, version: string | null = null): Promise<LabPlan> {
    const mainCommit = request.compare ? this.#sources.mainCommit() : null;
    const vivaldi = await this.#sources.vivaldi(request.channel, version);
    const jobs = [...jobsOf(request, 'ref', request.refCommit), ...(mainCommit === null ? [] : jobsOf(request, 'main', mainCommit))];
    return { ...request, mainCommit, vivaldi, vivaldiVersion: upstreamVersion(vivaldi.version), jobs };
  }
}
