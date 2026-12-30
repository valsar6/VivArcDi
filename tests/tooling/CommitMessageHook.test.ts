import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, existsSync, mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test, type TestContext } from 'node:test';

const HOOK = resolve('scripts/git-hooks/commit-msg');
const INSTALLER = resolve('scripts/install-hooks.mjs');
const CLEAN = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_') && name !== 'CI'));
const IDENTITY = ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false'];
const subjectOf = (length: number): string => 'Refuse '.padEnd(length, 'x');

type Git = (...args: string[]) => { status: number | null; stdout: string; stderr: string };

function repository(context: TestContext): { root: string; git: Git } {
  const root = mkdtempSync(join(tmpdir(), 'vivarcdi-hook-'));
  context.after(() => rmSync(root, { recursive: true, force: true }));
  const git: Git = (...args) => spawnSync('git', [...IDENTITY, ...args], { cwd: root, env: CLEAN, encoding: 'utf8' });
  git('init', '-q', '-b', 'main');
  return { root, git };
}

function hooked(context: TestContext): Git {
  const { root, git } = repository(context);
  const target = join(root, '.git', 'hooks', 'commit-msg');
  copyFileSync(HOOK, target);
  chmodSync(target, 0o755);
  return git;
}

const commit = (git: Git, message: string): ReturnType<Git> => git('commit', '--allow-empty', '-qm', message);

for (const length of [50, 80]) {
  test(`lets a subject of ${length} characters through`, (context) => {
    assert.equal(commit(hooked(context), subjectOf(length)).status, 0);
  });
}

for (const length of [49, 81]) {
  test(`refuses a subject of ${length} characters`, (context) => {
    const git = hooked(context);

    const result = commit(git, subjectOf(length));

    assert.equal(result.status, 1);
    assert.match(result.stderr, new RegExp(`the subject has ${length} characters, not 50 to 80`));
    assert.notEqual(git('rev-parse', '--verify', 'HEAD').status, 0, 'nothing was committed');
  });
}

test('counts characters, not bytes', (context) => {
  const git = hooked(context);

  assert.equal(commit(git, 'é'.repeat(80)).status, 0);
  assert.equal(commit(git, 'é'.repeat(49)).status, 1);
});

test('reads the subject below the comments of the editor', (context) => {
  const { root } = repository(context);
  const editor = `printf '\\n# Please enter the commit message\\n${subjectOf(50)}\\n# ------------------------ >8 ------------------------\\ndiff\\n' >`;
  copyFileSync(HOOK, join(root, '.git', 'hooks', 'commit-msg'));

  const result = spawnSync('git', [...IDENTITY, 'commit', '--allow-empty', '-qv'], { cwd: root, env: { ...CLEAN, GIT_EDITOR: editor }, encoding: 'utf8' });

  assert.equal(result.status, 0, result.stderr);
});

test('leaves merges and fixup commits alone', (context) => {
  const git = hooked(context);
  commit(git, subjectOf(50));
  git('switch', '-qc', 'topic');
  commit(git, subjectOf(51));
  git('switch', '-q', 'main');

  assert.equal(git('merge', '--no-ff', '-m', 'Merge topic', 'topic').status, 0);
  assert.equal(git('commit', '--allow-empty', '-q', '--fixup', 'HEAD').status, 0);
});

test('installs every hook of the folder', (context) => {
  const { root } = repository(context);

  assert.equal(spawnSync(process.execPath, [INSTALLER], { cwd: root, env: CLEAN }).status, 0);

  for (const name of ['commit-msg', 'pre-push']) {
    const target = join(root, '.git', 'hooks', name);
    assert.ok(existsSync(target), `${name} is installed`);
    assert.ok((statSync(target).mode & 0o100) !== 0, `${name} can run`);
  }
});
