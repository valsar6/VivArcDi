import { rm } from 'node:fs/promises';
import { runCommand } from './CommandRunner.js';
import type { CommandRunner } from './CommandRunner.js';
import { WATCH_LABEL } from './IssueText.js';
import type { ArtifactStore, IssueSource, TriageIssue } from './TriageTypes.js';
import { WatchAuthors } from './WatchAuthors.js';

const FIELDS = 'number,title,state,labels,body,author,comments';
const LIST_LIMIT = '100';
const NOT_FOUND = 'Could not resolve to';
const COMMIT = /^[0-9a-f]{40}$/;

interface Author {
  login: string;
}

interface RawIssue {
  number: number;
  title: string;
  state: 'OPEN' | 'CLOSED';
  labels: Array<{ name: string }>;
  body: string;
  author: Author;
  comments: Array<{ author: Author; authorAssociation: string; body: string; createdAt: string }>;
}

export class GhTriageGateway implements IssueSource, ArtifactStore {
  #run: CommandRunner;
  #cwd: string;

  /**
   * @param run Runs `gh`; a fake in tests.
   * @param cwd The checkout whose repository `gh` reads.
   */
  constructor(run: CommandRunner = runCommand, cwd: string = process.cwd()) {
    this.#run = run;
    this.#cwd = cwd;
  }

  public open(): Promise<TriageIssue[]> {
    return this.#list('open');
  }

  public all(): Promise<TriageIssue[]> {
    return this.#list('all');
  }

  public async one(number: number): Promise<TriageIssue | null> {
    try {
      const reply = await this.#gh(['issue', 'view', String(number), '--json', FIELDS]);
      return GhTriageGateway.#issue(JSON.parse(reply) as RawIssue);
    } catch (error) {
      if (error instanceof Error && error.message.includes(NOT_FOUND)) {
        return null;
      }
      throw error;
    }
  }

  public async comment(number: number, body: string): Promise<void> {
    await this.#gh(['issue', 'comment', String(number), '--body-file', '-'], body);
  }

  public async download(runId: string, name: string, into: string): Promise<void> {
    await rm(into, { recursive: true, force: true });
    await this.#gh(['run', 'download', runId, '--name', name, '--dir', into]);
  }

  public async headSha(runId: string): Promise<string | null> {
    try {
      const { headSha } = JSON.parse(await this.#gh(['run', 'view', runId, '--json', 'headSha'])) as { headSha: string };
      return COMMIT.test(headSha) ? headSha : null;
    } catch {
      return null;
    }
  }

  async #list(state: 'open' | 'all'): Promise<TriageIssue[]> {
    const reply = await this.#gh(['issue', 'list', '--label', WATCH_LABEL, '--state', state, '--limit', LIST_LIMIT, '--json', FIELDS]);
    return (JSON.parse(reply) as RawIssue[]).map((raw) => GhTriageGateway.#issue(raw));
  }

  #gh(args: string[], input?: string): Promise<string> {
    return this.#run('gh', args, input === undefined ? { cwd: this.#cwd } : { cwd: this.#cwd, input });
  }

  static #issue(raw: RawIssue): TriageIssue {
    return {
      number: raw.number,
      title: raw.title,
      state: raw.state,
      labels: raw.labels.map((label) => label.name),
      body: raw.body,
      authorLogin: raw.author.login,
      comments: raw.comments
        .filter(({ author, authorAssociation }) => WatchAuthors.isTrusted(author.login, authorAssociation))
        .map(({ author, body, createdAt }) => ({ authorLogin: author.login, body, createdAt })),
    };
  }
}
