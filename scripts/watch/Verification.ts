import { BOOT_CHECK_NAME } from '../live/checks/BootCheck.js';
import { SELECTOR_CHECK_PREFIX } from '../live/checks/SelectorCheck.js';
import type { RunKind, RunOutcome } from '../lab/LabPlan.js';
import { Fingerprint } from './Fingerprint.js';
import { WATCH_LABEL } from './IssueText.js';
import { ReportReader } from './ReportReader.js';
import type { TriageIssue, WatchReport } from './TriageTypes.js';
import { VerificationMarker } from './VerificationMarker.js';
import type { LabRequest } from './VerificationTypes.js';
import { WatchAuthors } from './WatchAuthors.js';

export const VERIFY_REPEAT = 3;
export const DEFAULT_LIMIT = 3;
export const VERIFY_POLL_SECONDS = 30;
export const VERIFY_TIME_LIMIT_MINUTES = 45;
export const LAB_WORKFLOW = 'live-lab.yml';

const COMMIT = /^[0-9a-f]{40}$/;
const VERSION = /^\d+(\.\d+){1,4}$/;
const SEPARATOR = ';';

export interface Need {
  report: WatchReport;
  fingerprint: string;
}

export type RunProblem = 'failed' | 'was skipped' | 'did not run';

export interface CheckProblem {
  name: string;
  runs: Array<{ run: number; result: RunProblem; catalog?: true }>;
}

export type Step = 'verify' | 'close' | 'already verified';

export type Verdict =
  | { state: 'pass' }
  | { state: 'reproduced'; problems: CheckProblem[] }
  | { state: 'unfinished'; detail: string };

function problemOf(outcome: RunOutcome, name: string): RunProblem | null {
  const result = outcome.results.find((item) => item.name === name);
  if (result?.outcome === 'pass') {
    return null;
  }
  if (result?.outcome === 'fail') {
    return 'failed';
  }
  return result?.outcome === 'skipped' ? 'was skipped' : 'did not run';
}

const isScenario = (name: string): boolean => name !== BOOT_CHECK_NAME && !name.startsWith(SELECTOR_CHECK_PREFIX);

interface ExpectedRun {
  kind: RunKind;
  run: number;
}

/** The runs the lab plans for a request: see `jobsOf` of `LabPlanner`. */
function expectedRuns({ only, repeat, full }: LabRequest): ExpectedRun[] {
  const repeats = (kind: RunKind): ExpectedRun[] => Array.from({ length: repeat }, (_, index) => ({ kind, run: index + 1 }));
  if (only.length === 0) {
    return repeats('full');
  }
  return [...repeats('selection'), ...(full ? [{ kind: 'full' as const, run: 1 }] : [])];
}

function completeRuns(request: LabRequest, outcomes: readonly RunOutcome[]): RunOutcome[] | null {
  const usable = outcomes.filter((outcome) => outcome.finished && outcome.side === 'ref' && outcome.commit === request.ref);
  const expected = expectedRuns(request);
  const runs = expected.flatMap(({ kind, run }) => usable.find((outcome) => outcome.kind === kind && outcome.run === run) ?? []);
  return runs.length === expected.length && outcomes.length === expected.length ? runs : null;
}

export class Verification {
  /**
   * @param issue A watch issue.
   * @returns The report to verify and the fingerprint of its failing checks, or why the issue is skipped.
   */
  public static need(issue: TriageIssue): Need | string {
    if (issue.state !== 'OPEN' || !issue.labels.includes(WATCH_LABEL)) {
      return 'not an open watch issue';
    }
    if (!WatchAuthors.isWatch(issue.authorLogin)) {
      return 'not opened by the watch';
    }
    const report = ReportReader.latest(issue);
    const reason = Verification.#unverifiable(report);
    return report === null || reason !== null ? (reason ?? 'no watch report') : Verification.#unverified(issue, report);
  }

  /**
   * @param report The failing report.
   * @param commit The commit of its run.
   * @returns The lab run that repeats the failing checks of the report: the failing scenarios are selected,
   * and the boot and selector checks, which no selection names, ask for the full catalog.
   * @throws {Error} When the commit, the version or a check name cannot be passed to the lab as it is.
   */
  public static request(report: WatchReport, commit: string): LabRequest {
    const { channel, version, failing: checks } = report;
    if (!COMMIT.test(commit)) {
      throw new Error(`"${commit}" is not a commit`);
    }
    if (!VERSION.test(version)) {
      throw new Error(`"${version}" is not a Vivaldi version`);
    }
    const wrong = checks.find((name) => name === '' || name !== name.trim() || name.includes(SEPARATOR));
    if (wrong !== undefined) {
      throw new Error(`the check "${wrong}" cannot be selected`);
    }
    const only = checks.filter(isScenario);
    const full = only.length < checks.length;
    return { ref: commit, channel, version, checks, only, repeat: VERIFY_REPEAT, full, compare: false };
  }

  /**
   * @param issue A watch issue whose latest report needs verification.
   * @param need That report and its fingerprint.
   * @param commit The commit of the run of the report.
   * @returns `verify` when the checks were not verified on that commit, `close` when they passed there but
   * the issue is still open, with no newer report and not reopened, else `already verified`.
   */
  public static step(issue: TriageIssue, { fingerprint }: Need, commit: string): Step {
    const done = VerificationMarker.findIn(issue.comments, fingerprint).filter((record) => record.commit === commit);
    if (done.length === 0) {
      return 'verify';
    }
    const passed = done.find((record) => record.outcome === 'pass');
    const unclosed = passed !== undefined && issue.reopened !== true && !Verification.#reportedSince(issue, passed.at);
    return unclosed ? 'close' : 'already verified';
  }

  /**
   * @param report A report.
   * @returns The Vivaldi build of the report, as `channel/version`.
   */
  public static build({ channel, version }: WatchReport): string {
    return `${channel}/${version}`;
  }

  /**
   * @param request The lab run that was asked for.
   * @param outcomes The outcomes its runs saved.
   * @returns `pass` when every failing check passed in every run, `reproduced` with what did not,
   * `unfinished` when a repeat is missing or did not finish.
   */
  public static verdict(request: LabRequest, outcomes: readonly RunOutcome[]): Verdict {
    const runs = completeRuns(request, outcomes);
    if (runs === null) {
      const finished = outcomes.filter((outcome) => outcome.finished).length;
      return { state: 'unfinished', detail: `${finished} of ${expectedRuns(request).length} runs finished as asked` };
    }
    const mixed = request.only.length > 0 && request.full;
    const problems = request.checks.map((name) => ({
      name,
      runs: runs.flatMap((outcome) => {
        const result = problemOf(outcome, name);
        const catalog = mixed && outcome.kind === 'full' ? { catalog: true as const } : {};
        return result === null ? [] : [{ run: outcome.run, result, ...catalog }];
      }),
    }));
    const reproduced = problems.filter((problem) => problem.runs.length > 0);
    return reproduced.length === 0 ? { state: 'pass' } : { state: 'reproduced', problems: reproduced };
  }

  /**
   * @param issue The issue as read again after the lab run, or null when it is gone.
   * @param fingerprint The fingerprint of the verified failing checks.
   * @returns Whether the result no longer answers the latest report of the issue.
   */
  public static stale(issue: TriageIssue | null, fingerprint: string): boolean {
    if (issue === null || issue.state !== 'OPEN') {
      return true;
    }
    const report = ReportReader.latest(issue);
    return report?.outcome !== 'fail' || Fingerprint.of(report.failing) !== fingerprint;
  }

  static #reportedSince(issue: TriageIssue, time: string): boolean {
    return issue.comments.some((comment) => WatchAuthors.isWatch(comment.authorLogin) && comment.createdAt > time);
  }

  static #unverifiable(report: WatchReport | null): string | null {
    if (report === null) {
      return 'no watch report';
    }
    if (report.outcome !== 'fail') {
      return report.outcome === 'pass' ? 'passes' : 'could not be checked';
    }
    if (report.failing.length === 0) {
      return 'no failing checks';
    }
    return report.runId === '' ? 'names no run' : null;
  }

  static #unverified(issue: TriageIssue, report: WatchReport): Need | string {
    const fingerprint = Fingerprint.of(report.failing);
    if (!Fingerprint.findIn(issue.comments).includes(fingerprint)) {
      return 'not triaged';
    }
    const gone = VerificationMarker.saidUnavailable(issue.comments, Verification.build(report));
    return gone ? 'version already reported unavailable' : { report, fingerprint };
  }
}
