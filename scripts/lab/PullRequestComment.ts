import type { GitHubFetch } from '../watch/IssueTracker.js';

export const COMMENT_MARK = '<!-- vivarcdi-live-lab -->';

interface Comment {
  id: number;
  body?: string;
  user?: { login?: string } | null;
}

const API = 'https://api.github.com';
const AUTHOR = 'github-actions[bot]';
const PAGE_SIZE = 100;

export class PullRequestComment {
  #repository: string;
  #token: string;
  #fetch: GitHubFetch;

  /**
   * Keeps one comment of the lab workflow on a pull request (spec 106, FR-13).
   *
   * @param repository `owner/name`.
   * @param token A token allowed to write pull requests, usually the workflow's `GITHUB_TOKEN`.
   * @param fetchImpl Fetches a URL; a fake in tests.
   */
  constructor(repository: string, token: string, fetchImpl: GitHubFetch = fetch) {
    this.#repository = repository;
    this.#token = token;
    this.#fetch = fetchImpl;
  }

  /**
   * Updates the lab comment of the pull request, or creates it when there is none.
   *
   * @param pullRequest The pull request number.
   * @param markdown The summary of the run.
   * @returns `created <id>` or `updated <id>`.
   * @throws {Error} When GitHub refuses a request.
   */
  public async write(pullRequest: number, markdown: string): Promise<string> {
    const body = { body: `${COMMENT_MARK}\n${markdown}` };
    const existing = await this.#find(pullRequest);
    if (existing !== undefined) {
      await this.#call(`/repos/${this.#repository}/issues/comments/${existing.id}`, 'PATCH', body);
      return `updated ${existing.id}`;
    }
    const created = (await this.#call(this.commentsPath(pullRequest), 'POST', body)) as Comment;
    return `created ${created.id}`;
  }

  /**
   * GitHub serves the conversation of a pull request on the comments of the issue with its number.
   *
   * @param number The pull request number.
   * @returns The API path of its conversation comments.
   */
  public commentsPath(number: number): string {
    return `/repos/${this.#repository}/issues/${number}/comments`;
  }

  async #find(pullRequest: number): Promise<Comment | undefined> {
    for (let page = 1; ; page++) {
      const comments = (await this.#call(`${this.commentsPath(pullRequest)}?per_page=${PAGE_SIZE}&page=${page}`, 'GET')) as Comment[];
      const mine = comments.find((comment) => comment.user?.login === AUTHOR && (comment.body ?? '').startsWith(COMMENT_MARK));
      if (mine !== undefined || comments.length < PAGE_SIZE) {
        return mine;
      }
    }
  }

  async #call(path: string, method: string, body?: object): Promise<unknown> {
    const init: RequestInit = {
      method,
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${this.#token}`,
        'X-GitHub-Api-Version': '2022-11-28',
      },
    };
    if (body !== undefined) {
      init.body = JSON.stringify(body);
    }
    const response = await this.#fetch(`${API}${path}`, init);
    if (!response.ok) {
      throw new Error(`GitHub ${method} ${path} answered HTTP ${response.status}`);
    }
    return response.json();
  }
}
