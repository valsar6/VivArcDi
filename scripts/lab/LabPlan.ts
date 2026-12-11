import type { CheckResult } from '../live/Report.js';
import type { PackageEntry } from '../watch/AptIndex.js';
import type { Channel } from '../watch/IssueText.js';

export type Side = 'ref' | 'main';
export type RunKind = 'selection' | 'full';
export type Trigger = 'dispatch' | 'pull request';

export interface LabJobPlan {
  id: string;
  side: Side;
  commit: string;
  kind: RunKind;
  only: string[];
  runs: number[];
}

export interface LabPlan {
  trigger: Trigger;
  ref: string;
  refCommit: string;
  mainCommit: string | null;
  channel: Channel;
  vivaldi: PackageEntry;
  vivaldiVersion: string;
  selection: string[];
  repeat: number;
  full: boolean;
  compare: boolean;
  pullRequest: number | null;
  jobs: LabJobPlan[];
}

export type Stage = 'download' | 'live run' | 'time limit' | 'not started' | 'no result';

export interface RunOutcome {
  name: string;
  side: Side;
  kind: RunKind;
  run: number;
  commit: string;
  finished: boolean;
  stage: Stage | null;
  detail: string;
  results: CheckResult[];
}

const SPEC_NUMBER = /^\d{3}$/;
const MAX_SLUG_LENGTH = 40;
const SELECTION_SLUG = 'selection';

/**
 * @param selection The scenario names or spec numbers of a plan.
 * @returns The spec numbers joined with `-` when the selection is only spec numbers and the result fits in
 * 40 characters, else `selection`: artifact names take no spaces or commas.
 */
export function slug(selection: readonly string[]): string {
  const joined = selection.join('-');
  const numbers = selection.length > 0 && selection.every((entry) => SPEC_NUMBER.test(entry));
  return numbers && joined.length <= MAX_SLUG_LENGTH ? joined : SELECTION_SLUG;
}

/**
 * @param plan The lab plan.
 * @param job One job of the plan.
 * @param run The number of the run inside the job.
 * @returns The artifact name of the run, e.g. `lab-ref-080-2` or `lab-main-full-1`.
 */
export function runName(plan: LabPlan, job: LabJobPlan, run: number): string {
  const what = job.kind === 'full' ? 'full' : slug(plan.selection);
  return `lab-${job.side}-${what}-${run}`;
}
