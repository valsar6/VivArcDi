import type { RunOutcome } from '../lab/LabPlan.js';
import type { Channel } from './IssueText.js';
import type { TriageIssue } from './TriageTypes.js';

export interface LabRequest {
  ref: string;
  channel: Channel;
  version: string;
  checks: string[];
  only: string[];
  repeat: number;
  full: boolean;
  compare: boolean;
}

export type LabRunResult =
  | { state: 'finished'; url: string; outcomes: RunOutcome[] }
  | { state: 'refused' | 'failed' | 'timeout' | 'no result'; detail: string; url?: string };

export interface VerificationGitHub {
  openWatchIssues(): Promise<TriageIssue[]>;
  issue(number: number): Promise<TriageIssue | null>;
  runCommit(runUrl: string): Promise<string | null>;
  comment(issue: number, body: string): Promise<void>;
  close(issue: number): Promise<void>;
}

export interface VivaldiIndex {
  offers(channel: Channel, version: string): Promise<boolean>;
}

export interface VerificationLab {
  run(request: LabRequest): Promise<LabRunResult>;
}
