import { IssueText } from '../../scripts/watch/IssueText.js';
import type { WatchResult } from '../../scripts/watch/IssueText.js';
import type {
  ArtifactStore,
  IssueSource,
  SourceTree,
  TriageAgent,
  IssueComment,
  TriageIssue,
  TriageRequest,
} from '../../scripts/watch/TriageTypes.js';

export const BOT = 'app/github-actions';
export const RUN_URL = 'https://github.com/valsar6/VivArcDi/actions/runs/50278853519';

export function reportText(names: string[], changes: Partial<WatchResult> = {}): string {
  return IssueText.report({
    channel: 'stable',
    version: '8.3.4191.59',
    outcome: 'fail',
    failures: names.map((name) => ({ name, detail: 'Timed out' })),
    skipped: [],
    passes: 181,
    runUrl: RUN_URL,
    ...changes,
  });
}

export function comment(body: string, createdAt: string, authorLogin = BOT): IssueComment {
  return { authorLogin, body, createdAt };
}

export function watchIssue(number: number, changes: Partial<TriageIssue> = {}): TriageIssue {
  return {
    number,
    title: 'Vivaldi stable 8.3.4191.59 breaks VivArcDi',
    state: 'OPEN',
    labels: ['snapshot-watch', 'channel:stable'],
    body: reportText(['first check']),
    authorLogin: BOT,
    comments: [],
    ...changes,
  };
}

export class Calls {
  readonly list: string[] = [];
  readonly writes: string[] = [];
}

export class FakeIssueSource implements IssueSource {
  readonly posted: Array<{ issue: number; body: string }> = [];
  failComment: number | null = null;
  closed: TriageIssue[] = [];
  failAll = false;

  constructor(
    readonly issues: TriageIssue[],
    readonly calls: Calls,
  ) {}

  async open(): Promise<TriageIssue[]> {
    this.calls.list.push('open');
    return this.issues;
  }

  async one(number: number): Promise<TriageIssue | null> {
    this.calls.list.push(`one ${number}`);
    return this.issues.find((issue) => issue.number === number) ?? null;
  }

  async all(): Promise<TriageIssue[]> {
    this.calls.list.push('all');
    if (this.failAll) {
      throw new Error('HTTP 500');
    }
    return [...this.issues, ...this.closed];
  }

  async comment(number: number, body: string): Promise<void> {
    if (this.failComment === number) {
      throw new Error('HTTP 502');
    }
    this.calls.list.push(`comment ${number}`);
    this.calls.writes.push(`comment ${number}`);
    this.posted.push({ issue: number, body });
  }
}

export class FakeArtifactStore implements ArtifactStore {
  failDownloadInto: string | null = null;
  sha: string | null = 'a'.repeat(40);

  constructor(readonly calls: Calls) {}

  async download(runId: string, name: string, into: string): Promise<void> {
    this.calls.list.push(`download ${runId} ${name} ${into}`);
    if (this.failDownloadInto !== null && into.includes(this.failDownloadInto)) {
      throw new Error('no artifact found');
    }
  }

  async headSha(runId: string): Promise<string | null> {
    this.calls.list.push(`headSha ${runId}`);
    return this.sha;
  }
}

export class FakeSourceTree implements SourceTree {
  constructor(readonly calls: Calls) {}

  async extract(ref: string, into: string): Promise<void> {
    this.calls.list.push(`extract ${ref} ${into}`);
  }
}

export class FakeAgent implements TriageAgent {
  readonly requests: TriageRequest[] = [];
  reply = 'classification: intermittent';
  failFor: number | null = null;

  constructor(readonly calls: Calls) {}

  async run(request: TriageRequest): Promise<string> {
    this.calls.list.push(`agent ${request.issue}`);
    this.requests.push(request);
    if (this.failFor === request.issue) {
      throw new Error('timed out');
    }
    return this.reply;
  }
}

export function triageRequest(changes: Partial<TriageRequest> = {}): TriageRequest {
  return {
    issue: 640,
    report: {
      channel: 'stable',
      version: '8.3.4191.59',
      outcome: 'fail',
      failing: ['first check'],
      runUrl: RUN_URL,
      runId: '50278853519',
      artifact: 'live-stable-8.3.4191.59',
      text: reportText(['first check']),
    },
    artifactDir: '/cache/640-50278853519',
    commit: { sha: 'a'.repeat(40), dir: '/cache/src-a', fallback: false },
    mainDir: '/cache/src-main',
    related: [],
    ...changes,
  };
}
