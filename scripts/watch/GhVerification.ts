import type { GhApi } from './GhApi.js';
import { WATCH_LABEL } from './IssueText.js';
import type { IssueComment, TriageIssue } from './TriageTypes.js';
import type { VerificationGitHub } from './VerificationTypes.js';
import { WatchAuthors } from './WatchAuthors.js';

const WATCH_WORKFLOW = '.github/workflows/snapshot-watch.yml';
const RUN_URL = /^https:\/\/github\.com\/([^/]+\/[^/]+)\/actions\/runs\/(\d+)$/;
const COMMIT = /^[0-9a-f]{40}$/;
const NOT_FOUND = /HTTP (404|410)/;

interface RawIssue {
  number: number;
  title: string;
  state: 'open' | 'closed';
  state_reason?: string | null;
  labels: Array<{ name: string }>;
  body: string | null;
  user: { login: string };
  pull_request?: object;
}

interface RawComment {
  user: { login: string };
  author_association: string;
  body: string | null;
  created_at: string;
}

interface RawRun {
  path: string;
  head_sha: string;
  head_repository: { full_name: string } | null;
}

export class GhVerification implements VerificationGitHub {
  #api: GhApi;

  /**
   * The issues and runs of the verification. Comments of people who are neither the watch nor members of the
   * repository are not read, so they can neither start nor silence a verification.
   *
   * @param api The repository.
   */
  constructor(api: GhApi) {
    this.#api = api;
  }

  public async openWatchIssues(): Promise<TriageIssue[]> {
    const raw = await this.#api.list<RawIssue>(`issues?state=open&labels=${WATCH_LABEL}&per_page=100`);
    return Promise.all(raw.filter((issue) => issue.pull_request === undefined).map((issue) => this.#withComments(issue)));
  }

  public async issue(number: number): Promise<TriageIssue | null> {
    try {
      const raw = await this.#api.get<RawIssue>(`issues/${number}`);
      return raw.pull_request === undefined ? await this.#withComments(raw) : null;
    } catch (error) {
      if (error instanceof Error && NOT_FOUND.test(error.message)) {
        return null;
      }
      throw error;
    }
  }

  public async runCommit(runUrl: string): Promise<string | null> {
    const [, repository, id] = RUN_URL.exec(runUrl) ?? [];
    if (id === undefined || !this.#ours(repository)) {
      return null;
    }
    try {
      return this.#watchedCommit(await this.#api.get<RawRun>(`actions/runs/${id}`));
    } catch {
      return null;
    }
  }

  public async comment(issue: number, body: string): Promise<void> {
    await this.#api.send('POST', `issues/${issue}/comments`, { body });
  }

  public async close(issue: number): Promise<void> {
    await this.#api.send('PATCH', `issues/${issue}`, { state: 'closed', state_reason: 'completed' });
  }

  #watchedCommit({ path, head_sha: sha, head_repository: head }: RawRun): string | null {
    const watched = path.split('@')[0] === WATCH_WORKFLOW && this.#ours(head?.full_name);
    return watched && COMMIT.test(sha) ? sha : null;
  }

  #ours(repository: string | undefined): boolean {
    return repository?.toLowerCase() === this.#api.repository.toLowerCase();
  }

  async #withComments(raw: RawIssue): Promise<TriageIssue> {
    const comments = await this.#api.list<RawComment>(`issues/${Number(raw.number)}/comments?per_page=100`);
    return {
      number: raw.number,
      title: raw.title,
      state: raw.state === 'open' ? 'OPEN' : 'CLOSED',
      reopened: raw.state_reason === 'reopened',
      labels: raw.labels.map((label) => label.name),
      body: raw.body ?? '',
      authorLogin: raw.user.login,
      comments: comments.filter((comment) => WatchAuthors.isTrusted(comment.user.login, comment.author_association)).map((comment): IssueComment => ({
        authorLogin: comment.user.login, body: comment.body ?? '', createdAt: comment.created_at,
      })),
    };
  }
}
