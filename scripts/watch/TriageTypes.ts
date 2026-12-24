import type { Channel, WatchOutcome } from './IssueText.js';

export interface IssueComment {
  authorLogin: string;
  body: string;
  createdAt: string;
}

export interface TriageIssue {
  number: number;
  title: string;
  state: 'OPEN' | 'CLOSED';
  reopened?: boolean;
  labels: string[];
  body: string;
  authorLogin: string;
  comments: IssueComment[];
}

export interface WatchReport {
  channel: Channel;
  version: string;
  outcome: WatchOutcome;
  failing: string[];
  runUrl: string;
  runId: string;
  artifact: string;
  text: string;
}

export interface TriageRequest {
  issue: number;
  report: WatchReport;
  artifactDir: string;
  commit: { sha: string; dir: string; fallback: boolean };
  mainDir: string;
  related: TriageIssue[];
}

export interface IssueSource {
  open(): Promise<TriageIssue[]>;
  one(number: number): Promise<TriageIssue | null>;
  all(): Promise<TriageIssue[]>;
  comment(number: number, body: string): Promise<void>;
}

export interface ArtifactStore {
  download(runId: string, name: string, into: string): Promise<void>;
  headSha(runId: string): Promise<string | null>;
}

export interface SourceTree {
  extract(ref: string, into: string): Promise<void>;
}

export interface TriageAgent {
  run(request: TriageRequest, signal: AbortSignal): Promise<string>;
}
