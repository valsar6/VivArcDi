import type { Outcome } from '../../scripts/live/Report.js';
import type { RunOutcome } from '../../scripts/lab/LabPlan.js';
import { Fingerprint } from '../../scripts/watch/Fingerprint.js';
import { VerificationMarker } from '../../scripts/watch/VerificationMarker.js';
import type { VerificationOutcome } from '../../scripts/watch/VerificationMarker.js';
import type { LabRequest } from '../../scripts/watch/VerificationTypes.js';
import type { IssueComment, TriageIssue } from '../../scripts/watch/TriageTypes.js';
import { comment, reportText, watchIssue } from './fakes.js';

export const COMMIT = 'd'.repeat(40);

export const REQUEST: LabRequest = {
  ref: COMMIT,
  channel: 'stable',
  version: '8.3.4191.59',
  checks: ['first check', 'second check'],
  only: ['first check', 'second check'],
  repeat: 3,
  full: false,
  compare: false,
};

export function triageComment(names: string[]): IssueComment {
  return comment(`${Fingerprint.marker(Fingerprint.of(names))}\n\n### Agent triage`, '2026-12-02T00:00:00Z', 'valsar6');
}

export function verificationComment(names: string[], outcome: VerificationOutcome, commit = COMMIT): IssueComment {
  const marker = VerificationMarker.marker(Fingerprint.of(names), commit, outcome);
  return comment(`### Verification\n\n${marker}`, '2026-12-03T00:00:00Z', 'valsar6');
}

export function triaged(number: number, names = ['first check'], extra: IssueComment[] = []): TriageIssue {
  return watchIssue(number, { body: reportText(names), comments: [triageComment(names), ...extra] });
}

export function outcome(run: number, results: Array<[string, Outcome]>, changes: Partial<RunOutcome> = {}): RunOutcome {
  return {
    name: `lab-ref-selection-${run}`,
    side: 'ref',
    kind: 'selection',
    run,
    commit: COMMIT,
    finished: true,
    stage: null,
    detail: '',
    results: results.map(([name, result]) => ({ name, outcome: result, detail: 'Timed out' })),
    ...changes,
  };
}

export function passing(names = REQUEST.only): RunOutcome[] {
  return [1, 2, 3].map((run) => outcome(run, names.map((name) => [name, 'pass'])));
}
