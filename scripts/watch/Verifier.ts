import { ReportReader } from './ReportReader.js';
import type { TriageIssue } from './TriageTypes.js';
import { VerificationMarker } from './VerificationMarker.js';
import { Verification } from './Verification.js';
import type { Need, Step } from './Verification.js';
import { VerificationText } from './VerificationText.js';
import type { LabRequest, VerificationGitHub, VerificationLab, VivaldiIndex } from './VerificationTypes.js';

const NOT_WATCHED = 'not an open watch issue';

export interface VerifyOptions {
  issue?: number;
  limit: number;
  dryRun: boolean;
}

export interface VerifyItem {
  issue: number;
  status: 'closed' | 'reproduced' | 'unavailable' | 'planned' | 'stale' | 'skipped' | 'failed';
  note: string;
}

export interface VerifierParts {
  github: VerificationGitHub;
  lab: VerificationLab;
  index: VivaldiIndex;
}

type Outcome = Pick<VerifyItem, 'status' | 'note'>;

type Considered = Outcome & { verification?: true };

interface Candidate {
  number: number;
  issue: TriageIssue | null;
  need: Need | string;
}

interface Next {
  action: Step;
  commit: string | null;
}

const failed = (error: unknown): Outcome => ({ status: 'failed', note: error instanceof Error ? error.message : String(error) });

export class Verifier {
  #parts: VerifierParts;
  #log: (line: string) => void;

  /**
   * @param parts GitHub, the lab and the apt index.
   * @param log Receives the output lines.
   */
  constructor(parts: VerifierParts, log: (line: string) => void) {
    this.#parts = parts;
    this.#log = log;
  }

  /**
   * @param items What happened to the issues.
   * @returns 1 when an issue failed, else 0.
   */
  public static exitCode(items: VerifyItem[]): number {
    return items.some((item) => item.status === 'failed') ? 1 : 0;
  }

  /**
   * Verifies the watch issues that need it, one at a time. A failure of one issue does not stop the others.
   *
   * @param options The issue to limit to, the most issues to verify and whether to write nothing.
   * @returns What happened to every issue considered.
   * @throws {Error} When the issues cannot be read.
   */
  public async run({ issue: only, limit, dryRun }: VerifyOptions): Promise<VerifyItem[]> {
    const items: VerifyItem[] = [];
    let taken = 0;
    for (const candidate of await this.#candidates(only)) {
      const outcome = await this.#consider(candidate, dryRun, only !== undefined || taken < limit);
      if (outcome !== null) {
        taken += outcome.verification ? 1 : 0;
        items.push(this.#done(candidate.number, outcome));
      }
    }
    return items;
  }

  /** Null when the issue needs a verification and the limit leaves no room for it. */
  async #consider({ number, issue, need }: Candidate, dryRun: boolean, room: boolean): Promise<Considered | null> {
    if (issue === null || typeof need === 'string') {
      return { status: 'skipped', note: typeof need === 'string' ? need : NOT_WATCHED };
    }
    try {
      const { action, commit } = await this.#next(issue, need);
      if (action === 'already verified') {
        return { status: 'skipped', note: action };
      }
      if (action === 'close') {
        return await this.#closeAgain(number, dryRun);
      }
      return room ? { verification: true, ...(await this.#verify(number, need, commit, dryRun).catch(failed)) } : null;
    } catch (error) {
      return failed(error);
    }
  }

  async #candidates(only: number | undefined): Promise<Candidate[]> {
    const { github } = this.#parts;
    const found = only === undefined ? await github.openWatchIssues() : [await github.issue(only)];
    return found
      .map((issue) => ({ number: issue?.number ?? only ?? 0, issue, need: issue === null ? NOT_WATCHED : Verification.need(issue) }))
      .sort((left, right) => right.number - left.number);
  }

  /** The commit is read here only for checks that carry a verdict, to tell a new commit from a verified one. */
  async #next(issue: TriageIssue, need: Need): Promise<Next> {
    if (VerificationMarker.findIn(issue.comments, need.fingerprint).length === 0) {
      return { action: 'verify', commit: null };
    }
    const commit = await this.#commit(need.report.runUrl);
    return { action: Verification.step(issue, need, commit), commit };
  }

  async #commit(runUrl: string): Promise<string> {
    const commit = await this.#parts.github.runCommit(runUrl);
    if (commit === null) {
      throw new Error(`cannot read the commit of the watch run ${runUrl}`);
    }
    return commit;
  }

  /** The verdict `pass` is already on the issue: only the close is missing. */
  async #closeAgain(number: number, dryRun: boolean): Promise<Outcome> {
    if (dryRun) {
      this.#log(`#${number} would close: its checks already passed`);
      return { status: 'planned', note: '' };
    }
    const issue = await this.#parts.github.issue(number);
    const need = issue === null ? NOT_WATCHED : Verification.need(issue);
    if (issue === null || typeof need === 'string' || (await this.#next(issue, need)).action !== 'close') {
      return { status: 'stale', note: 'not closed' };
    }
    await this.#parts.github.close(number);
    return { status: 'closed', note: 'its checks had already passed' };
  }

  async #verify(number: number, need: Need, commit: string | null, dryRun: boolean): Promise<Outcome> {
    const { report } = need;
    if (!(await this.#parts.index.offers(report.channel, report.version))) {
      return this.#reportUnavailable(number, need, dryRun);
    }
    const request = Verification.request(report, commit ?? (await this.#commit(report.runUrl)));
    if (dryRun) {
      [`#${number} would dispatch:`, ...VerificationText.plan(request)].forEach((line) => this.#log(line));
      return { status: 'planned', note: '' };
    }
    return this.#conclude(number, need, request);
  }

  async #reportUnavailable(number: number, { report }: Need, dryRun: boolean): Promise<Outcome> {
    const build = `Vivaldi ${report.channel} ${report.version}`;
    if (dryRun) {
      this.#log(`#${number} would comment: ${build} is no longer available`);
      return { status: 'planned', note: '' };
    }
    await this.#parts.github.comment(number, VerificationText.unavailable(report));
    return { status: 'unavailable', note: `${build} is no longer available` };
  }

  async #conclude(number: number, need: Need, request: LabRequest): Promise<Outcome> {
    const result = await this.#parts.lab.run(request);
    if (result.state !== 'finished') {
      throw new Error(`lab ${result.state}: ${result.detail} ${result.url ?? ''}`.trim());
    }
    const verdict = Verification.verdict(request, result.outcomes);
    if (verdict.state === 'unfinished') {
      throw new Error(`lab unfinished: ${verdict.detail} ${result.url}`);
    }
    if (await this.#stale(number, need, request.ref)) {
      return { status: 'stale', note: result.url };
    }
    const { fingerprint } = need;
    await this.#parts.github.comment(number, VerificationText.comment({ request, runUrl: result.url, fingerprint, verdict }));
    if (verdict.state === 'reproduced') {
      return { status: 'reproduced', note: result.url };
    }
    await this.#parts.github.close(number);
    return { status: 'closed', note: result.url };
  }

  /** A newer report of the same checks makes the result stale only when it ran another commit. */
  async #stale(number: number, { report, fingerprint }: Need, commit: string): Promise<boolean> {
    const issue = await this.#parts.github.issue(number);
    if (issue === null || Verification.stale(issue, fingerprint)) {
      return true;
    }
    const runUrl = ReportReader.latest(issue)?.runUrl ?? '';
    return runUrl !== report.runUrl && (await this.#parts.github.runCommit(runUrl)) !== commit;
  }

  #done(issue: number, { status, note }: Outcome): VerifyItem {
    const shown = status === 'skipped' ? `(${note})` : note;
    this.#log(`#${issue} ${status}${shown === '' ? '' : ` ${shown}`}`);
    return { issue, status, note };
  }
}
