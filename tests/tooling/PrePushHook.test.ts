import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test, type TestContext } from 'node:test';

const HOOK = resolve('scripts/git-hooks/pre-push');
const ZERO = '0'.repeat(40);
const CLEAN = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')));
const FAILS_ON = (file: string): string => `node -e "process.exit(require('fs').existsSync('${file}') ? 1 : 0)"`;

function repository(context: TestContext): { root: string; git: (...args: string[]) => string; commit: (file: string) => string } {
  const root = mkdtempSync(join(tmpdir(), 'vivarcdi-hook-'));
  context.after(() => rmSync(root, { recursive: true, force: true }));
  const git = (...args: string[]): string =>
    execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', ...args], { cwd: root, env: CLEAN, encoding: 'utf8' }).trim();
  const commit = (file: string): string => {
    writeFileSync(join(root, file), '');
    git('add', file, 'package.json');
    git('commit', '-qm', file);
    return git('rev-parse', 'HEAD');
  };
  git('init', '-q');
  writeFileSync(join(root, 'package.json'), JSON.stringify({ scripts: { lint: FAILS_ON('lint-error'), typecheck: FAILS_ON('type-error') } }));
  mkdirSync(join(root, 'node_modules'));
  return { root, git, commit };
}

function push(root: string, sha: string): { status: number | null; stderr: string } {
  return spawnSync(HOOK, [], { cwd: root, env: CLEAN, input: `refs/heads/topic ${sha} refs/heads/topic ${ZERO}\n`, encoding: 'utf8' });
}

test('lets a clean commit through', (context) => {
  const { root, commit } = repository(context);

  assert.equal(push(root, commit('fine')).status, 0);
});

for (const [script, file] of [['lint', 'lint-error'], ['typecheck', 'type-error']] as const) {
  test(`refuses a push whose commit fails ${script}`, (context) => {
    const { root, commit } = repository(context);

    const result = push(root, commit(file));

    assert.equal(result.status, 1);
    assert.match(result.stderr, new RegExp(`${script} failed, push refused`));
  });
}

test('checks the pushed commit, not the working tree', (context) => {
  const { root, commit } = repository(context);
  const broken = commit('lint-error');
  rmSync(join(root, 'lint-error'));

  assert.equal(push(root, broken).status, 1);
});

test('skips a deleted branch', (context) => {
  const { root } = repository(context);

  assert.equal(push(root, ZERO).status, 0);
});

test('asks for npm ci when the dependencies are missing', (context) => {
  const { root, commit } = repository(context);
  const sha = commit('fine');
  rmSync(join(root, 'node_modules'), { recursive: true });

  const result = push(root, sha);

  assert.equal(result.status, 1);
  assert.match(result.stderr, /run 'npm ci'/);
  assert.ok(!existsSync(join(root, 'node_modules')));
});
