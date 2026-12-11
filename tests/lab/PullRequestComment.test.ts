import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COMMENT_MARK, PullRequestComment } from '../../scripts/lab/PullRequestComment.js';

const API = 'https://api.github.com/repos/valsar6/VivArcDi/';
const BOT = 'github-actions[bot]';
const PAGE_SIZE = 100;

interface FakeComment {
  id: number;
  body: string;
  user: { login: string };
}

class FakeGitHub {
  comments: FakeComment[] = [];
  requests: string[] = [];
  refuse = false;

  seed(body: string, login: string): void {
    this.comments.push({ id: this.comments.length + 1, body, user: { login } });
  }

  fetch = async (url: string, init?: RequestInit): Promise<Response> => {
    const method = init?.method ?? 'GET';
    const path = url.replace(API, '');
    this.requests.push(`${method} ${path}`);
    if (this.refuse) {
      return new Response('{}', { status: 403 });
    }
    const body = (typeof init?.body === 'string' ? JSON.parse(init.body) : {}) as { body?: string };
    return Response.json(this.#route(method, path, body.body ?? ''));
  };

  #route(method: string, path: string, text: string): unknown {
    if (method === 'GET') {
      const page = Number(/page=(\d+)$/.exec(path)?.[1] ?? '1');
      return this.comments.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
    }
    if (method === 'POST') {
      this.seed(text, BOT);
      return this.comments.at(-1);
    }
    const comment = this.comments.find((item) => item.id === Number(/comments\/(\d+)$/.exec(path)?.[1]));
    assert.ok(comment);
    comment.body = text;
    return comment;
  }
}

test('the pull request comment is written once and then updated', async () => {
  const github = new FakeGitHub();
  for (let index = 0; index < PAGE_SIZE; index++) {
    github.seed(`chat ${index}`, 'valsar6');
  }
  github.seed(`${COMMENT_MARK}\nsomeone copied the mark`, 'valsar6');
  const comment = new PullRequestComment('valsar6/VivArcDi', 'token', github.fetch);

  assert.equal(await comment.write(12, '## first'), 'created 102');
  assert.equal(await comment.write(12, '## second'), 'updated 102');

  assert.deepEqual(github.requests, [
    'GET issues/12/comments?per_page=100&page=1',
    'GET issues/12/comments?per_page=100&page=2',
    'POST issues/12/comments',
    'GET issues/12/comments?per_page=100&page=1',
    'GET issues/12/comments?per_page=100&page=2',
    'PATCH issues/comments/102',
  ]);
  assert.equal(github.comments.length, 102);
  assert.equal(github.comments[101]?.body, `${COMMENT_MARK}\n## second`);
  assert.equal(github.comments[100]?.body, `${COMMENT_MARK}\nsomeone copied the mark`);
  github.refuse = true;
  await assert.rejects(comment.write(12, '## third'), /HTTP 403/);
});

test('the comment path goes through the issues endpoint', () => {
  const comment = new PullRequestComment('valsar6/VivArcDi', 'token', async () => Response.json([]));

  assert.equal(comment.commentsPath(12), '/repos/valsar6/VivArcDi/issues/12/comments');
});
