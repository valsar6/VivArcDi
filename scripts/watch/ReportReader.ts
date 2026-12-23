import type { Channel, WatchOutcome } from './IssueText.js';
import type { TriageIssue, WatchReport } from './TriageTypes.js';

const BOT_LOGINS = ['app/github-actions', 'github-actions[bot]', 'github-actions'];
const HEADING = /^Vivaldi (snapshot|stable) (\S+) (passes the live checks|fails the live checks|could not be checked)/;
const OUTCOMES: Record<string, WatchOutcome> = {
  'passes the live checks': 'pass',
  'fails the live checks': 'fail',
  'could not be checked': 'infrastructure',
};
const FAIL_COUNT = /^Checks: (?:.*, )?fail (\d+)/m;
const RUN = /^Run: (\S+)/m;
const RUN_ID = /\/actions\/runs\/(\d+)$/;
const ARTIFACT = /^Artifact `(live-[\w.-]+)`/m;
const TABLE_HEADER = '| Check | Detail |\n|---|---|\n';
const ROW_START = '| ';
const CELL_BREAK = ' | ';

export class ReportReader {
  /**
   * @param issue A watch issue.
   * @returns The newest report written by the watch in the issue, or null when it holds none.
   */
  public static latest(issue: TriageIssue): WatchReport | null {
    const comments = issue.comments
      .filter((comment) => BOT_LOGINS.includes(comment.authorLogin))
      .sort((left, right) => left.createdAt.localeCompare(right.createdAt));
    const reports = [issue.body, ...comments.map((comment) => comment.body)].map((text) => ReportReader.#read(text));
    return reports.filter((report) => report !== null).at(-1) ?? null;
  }

  static #read(text: string): WatchReport | null {
    const normal = text.replace(/\r\n/g, '\n');
    const [, channel, version, heading] = HEADING.exec(normal) ?? [];
    const outcome = OUTCOMES[heading ?? ''];
    if (channel === undefined || version === undefined || outcome === undefined) {
      return null;
    }
    return {
      channel: channel as Channel,
      version,
      outcome,
      failing: ReportReader.#failing(normal),
      ...ReportReader.#evidence(normal),
      text,
    };
  }

  static #evidence(text: string): Pick<WatchReport, 'runUrl' | 'runId' | 'artifact'> {
    const runUrl = RUN.exec(text)?.[1] ?? '';
    return { runUrl, runId: RUN_ID.exec(runUrl)?.[1] ?? '', artifact: ARTIFACT.exec(text)?.[1] ?? '' };
  }

  static #failing(text: string): string[] {
    const count = Number(FAIL_COUNT.exec(text)?.[1] ?? 0);
    const table = text.split(TABLE_HEADER)[1] ?? '';
    return table
      .split('\n')
      .filter((line) => line.startsWith(ROW_START) && line.includes(CELL_BREAK))
      .slice(0, count)
      .map((line) => line.slice(ROW_START.length, line.indexOf(CELL_BREAK)));
  }
}
