import type { RunOutcome } from '../lab/LabPlan.js';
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
  runs: Array<{ run: number; result: RunProblem }>;
}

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

function completeRuns(request: LabRequest, outcomes: readonly RunOutcome[]): RunOutcome[] | null {
  const runs = outcomes
    .filter((outcome) => outcome.finished && outcome.side === 'ref' && outcome.commit === request.ref)
    .sort((left, right) => left.run - right.run);
  const expected = runs.length === request.repeat && outcomes.length === request.repeat;
  return expected && runs.every((outcome, index) => outcome.run === index + 1) ? runs : null;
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
   * @returns The lab run that repeats the failing checks of the report.
   * @throws {Error} When the commit, the version or a check name cannot be passed to the lab as it is.
   */
  public static request(report: WatchReport, commit: string): LabRequest {
    const { channel, version, failing: only } = report;
    if (!COMMIT.test(commit)) {
      throw new Error(`"${commit}" is not a commit`);
    }
    if (!VERSION.test(version)) {
      throw new Error(`"${version}" is not a Vivaldi version`);
    }
    const wrong = only.find((name) => name === '' || name !== name.trim() || name.includes(SEPARATOR));
    if (wrong !== undefined) {
      throw new Error(`the check "${wrong}" cannot be selected`);
    }
    return { ref: commit, channel, version, only, repeat: VERIFY_REPEAT, full: false, compare: false };
  }

  /**
   * @param request The lab run that was asked for.
   * @param outcomes The outcomes its runs saved.
   * @returns `pass` when every selected check passed in every repeat, `reproduced` with what did not,
   * `unfinished` when a repeat is missing or did not finish.
   */
  public static verdict(request: LabRequest, outcomes: readonly RunOutcome[]): Verdict {
    const runs = completeRuns(request, outcomes);
    if (runs === null) {
      const finished = outcomes.filter((outcome) => outcome.finished).length;
      return { state: 'unfinished', detail: `${finished} of ${request.repeat} runs finished as asked` };
    }
    const problems = request.only.map((name) => ({
      name,
      runs: runs.flatMap((outcome) => {
        const result = problemOf(outcome, name);
        return result === null ? [] : [{ run: outcome.run, result }];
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
    const verified = VerificationMarker.findIn(issue.comments, fingerprint).length > 0;
    return verified ? 'already verified' : { report, fingerprint };
  }
}
