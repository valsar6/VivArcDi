import { join } from 'node:path';
import { Fingerprint } from './Fingerprint.js';
import { ReportReader } from './ReportReader.js';
import { IssueText, WATCH_LABEL } from './IssueText.js';
import { TriageComment } from './TriageComment.js';
import type { PrivatePath } from './TriageComment.js';
import type {
  ArtifactStore,
  IssueSource,
  SourceTree,
  TriageAgent,
  TriageIssue,
  TriageRequest,
  WatchReport,
} from './TriageTypes.js';
import { WatchAuthors } from './WatchAuthors.js';

const TRIAGE_TIMEOUT_MS = 600_000;
const MAIN_REF = 'origin/main';
const NOT_WATCHED = 'not an open watch issue';

export interface TriageOptions {
  issue?: number;
  limit: number;
  dryRun: boolean;
}

export interface TriageItem {
  issue: number;
  status: 'triaged' | 'skipped' | 'failed';
  note: string;
}

export interface TriageParts {
  issues: IssueSource;
  artifacts: ArtifactStore;
  tree: SourceTree;
  agent: TriageAgent;
  cacheDir: string;
  privatePaths: PrivatePath[];
}

interface Need {
  report: WatchReport;
  fingerprint: string;
}

export class Triage {
  #parts: TriageParts;
  #log: (line: string) => void;

  /**
   * @param parts GitHub, the source checkouts, the agent, the cache and the paths no comment may show.
   * @param log Receives the output lines.
   */
  constructor(parts: TriageParts, log: (line: string) => void) {
    this.#parts = parts;
    this.#log = log;
  }

  /**
   * Triages the watch issues that need it. A failure of one issue does not stop the others.
   *
   * @param options The issue to limit to, the most issues to triage and whether to write nothing.
   * @returns What happened to every issue considered.
   * @throws {Error} When the issues cannot be read.
   */
  public async run(options: TriageOptions): Promise<TriageItem[]> {
    const items: TriageItem[] = [];
    let taken = 0;
    for (const { number, issue } of await this.#candidates(options.issue)) {
      const need = issue === null ? NOT_WATCHED : Triage.#need(issue);
      if (typeof need === 'string') {
        items.push(this.#done({ issue: number, status: 'skipped', note: need }));
      } else if (options.issue !== undefined || taken < options.limit) {
        taken += 1;
        items.push(await this.#triage(number, need, options.dryRun));
      }
    }
    return items;
  }

  async #candidates(only: number | undefined): Promise<Array<{ number: number; issue: TriageIssue | null }>> {
    const found = only === undefined ? await this.#parts.issues.open() : [await this.#parts.issues.one(only)];
    const watched = (issue: TriageIssue | null): boolean => issue?.state === 'OPEN' && issue.labels.includes(WATCH_LABEL);
    return found
      .map((issue) => ({ number: issue?.number ?? only ?? 0, issue: watched(issue) ? issue : null }))
      .sort((left, right) => right.number - left.number);
  }

  static #need(issue: TriageIssue): Need | string {
    if (!WatchAuthors.isWatch(issue.authorLogin)) {
      return 'not opened by the watch';
    }
    const report = ReportReader.latest(issue);
    if (report === null) {
      return 'no watch report';
    }
    if (report.outcome !== 'fail') {
      return report.outcome === 'pass' ? 'passes' : 'could not be checked';
    }
    if (report.failing.length === 0) {
      return 'no failing checks';
    }
    const fingerprint = Fingerprint.of(report.failing);
    return Fingerprint.findIn(issue.comments).includes(fingerprint) ? 'already triaged' : { report, fingerprint };
  }

  async #triage(issue: number, need: Need, dryRun: boolean): Promise<TriageItem> {
    try {
      const body = await this.#comment(issue, need);
      if (!dryRun) {
        await Triage.#step('comment', () => this.#parts.issues.comment(issue, body));
        return this.#done({ issue, status: 'triaged', note: '' });
      }
      const item = this.#done({ issue, status: 'triaged', note: '' });
      [`--- comment for #${issue} ---`, body, '--- end ---'].forEach((line) => this.#log(line));
      return item;
    } catch (error) {
      return this.#done({ issue, status: 'failed', note: error instanceof Error ? error.message : String(error) });
    }
  }

  async #comment(issue: number, { report, fingerprint }: Need): Promise<string> {
    const request = await this.#prepare(issue, report);
    const text = await Triage.#step('agent', async () => {
      const reply = await this.#parts.agent.run(request, AbortSignal.timeout(TRIAGE_TIMEOUT_MS));
      if (reply.trim() === '') {
        throw new Error('empty reply');
      }
      return reply.trim();
    });
    const privatePaths: PrivatePath[] = [
      ...this.#parts.privatePaths,
      [request.artifactDir, '<artifact>'],
      [request.commit.dir, '<repo>'],
      [request.mainDir, '<repo>'],
    ];
    return TriageComment.build({ runUrl: report.runUrl, sha: request.commit.sha, fingerprint, text, privatePaths });
  }

  async #prepare(issue: number, report: WatchReport): Promise<TriageRequest> {
    const artifactDir = join(this.#parts.cacheDir, `${issue}-${report.runId}`);
    await Triage.#step('download', () => this.#parts.artifacts.download(report.runId, report.artifact, artifactDir));
    const sha = await this.#parts.artifacts.headSha(report.runId).catch(() => null);
    const related = await Triage.#step('related', () => this.#related(report));
    return Triage.#step('source', async () => {
      const commit = sha === null ? null : { sha, dir: await this.#extract(sha, `src-${sha}`), fallback: false };
      const mainDir = await this.#extract(MAIN_REF, 'src-main');
      return { issue, report, artifactDir, mainDir, related, commit: commit ?? { sha: MAIN_REF, dir: mainDir, fallback: true } };
    });
  }

  async #related({ channel, version }: WatchReport): Promise<TriageIssue[]> {
    const watched = await this.#parts.issues.all();
    return watched.filter(
      (issue) => WatchAuthors.isWatch(issue.authorLogin) && IssueText.versionIn(issue.title, channel) === version,
    );
  }

  async #extract(ref: string, folder: string): Promise<string> {
    const into = join(this.#parts.cacheDir, folder);
    await this.#parts.tree.extract(ref, into);
    return into;
  }

  static async #step<Result>(name: string, work: () => Promise<Result>): Promise<Result> {
    try {
      return await work();
    } catch (error) {
      throw new Error(`(${name}): ${error instanceof Error ? error.message : String(error)}`, { cause: error });
    }
  }

  #done(item: TriageItem): TriageItem {
    const note = item.status === 'skipped' ? ` (${item.note})` : item.note && ` ${item.note}`;
    this.#log(`#${item.issue} ${item.status}${note}`);
    return item;
  }
}
