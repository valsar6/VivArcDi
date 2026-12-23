import { Verification } from './Verification.js';
import type { Need } from './Verification.js';
import { VerificationText } from './VerificationText.js';
import type { LabRequest, VerificationGitHub, VerificationLab } from './VerificationTypes.js';

const NOT_WATCHED = 'not an open watch issue';

export interface VerifyOptions {
  issue?: number;
  limit: number;
  dryRun: boolean;
}

export interface VerifyItem {
  issue: number;
  status: 'closed' | 'reproduced' | 'planned' | 'stale' | 'skipped' | 'failed';
  note: string;
}

export interface VerifierParts {
  github: VerificationGitHub;
  lab: VerificationLab;
}

type Outcome = Pick<VerifyItem, 'status' | 'note'>;

export class Verifier {
  #parts: VerifierParts;
  #log: (line: string) => void;

  /**
   * @param parts GitHub and the lab.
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
    for (const { number, need } of await this.#candidates(only)) {
      if (typeof need === 'string') {
        items.push(this.#done(number, { status: 'skipped', note: need }));
      } else if (only !== undefined || taken < limit) {
        taken += 1;
        items.push(this.#done(number, await this.#attempt(number, need, dryRun)));
      }
    }
    return items;
  }

  async #candidates(only: number | undefined): Promise<Array<{ number: number; need: Need | string }>> {
    const { github } = this.#parts;
    const found = only === undefined ? await github.openWatchIssues() : [await github.issue(only)];
    return found
      .map((issue) => ({ number: issue?.number ?? only ?? 0, need: issue === null ? NOT_WATCHED : Verification.need(issue) }))
      .sort((left, right) => right.number - left.number);
  }

  async #attempt(number: number, need: Need, dryRun: boolean): Promise<Outcome> {
    try {
      const request = await this.#request(need);
      if (dryRun) {
        [`#${number} would dispatch:`, ...VerificationText.plan(request)].forEach((line) => this.#log(line));
        return { status: 'planned', note: '' };
      }
      return await this.#verify(number, need.fingerprint, request);
    } catch (error) {
      return { status: 'failed', note: error instanceof Error ? error.message : String(error) };
    }
  }

  async #request({ report }: Need): Promise<LabRequest> {
    const commit = await this.#parts.github.runCommit(report.runUrl);
    if (commit === null) {
      throw new Error(`cannot read the commit of the watch run ${report.runUrl}`);
    }
    return Verification.request(report, commit);
  }

  async #verify(number: number, fingerprint: string, request: LabRequest): Promise<Outcome> {
    const result = await this.#parts.lab.run(request);
    if (result.state !== 'finished') {
      throw new Error(`lab ${result.state}: ${result.detail} ${result.url ?? ''}`.trim());
    }
    const verdict = Verification.verdict(request, result.outcomes);
    if (verdict.state === 'unfinished') {
      throw new Error(`lab unfinished: ${verdict.detail} ${result.url}`);
    }
    if (Verification.stale(await this.#parts.github.issue(number), fingerprint)) {
      return { status: 'stale', note: result.url };
    }
    await this.#parts.github.comment(number, VerificationText.comment({ request, runUrl: result.url, fingerprint, verdict }));
    if (verdict.state === 'reproduced') {
      return { status: 'reproduced', note: result.url };
    }
    await this.#parts.github.close(number);
    return { status: 'closed', note: result.url };
  }

  #done(issue: number, { status, note }: Outcome): VerifyItem {
    const shown = status === 'skipped' ? `(${note})` : note;
    this.#log(`#${issue} ${status}${shown === '' ? '' : ` ${shown}`}`);
    return { issue, status, note };
  }
}
