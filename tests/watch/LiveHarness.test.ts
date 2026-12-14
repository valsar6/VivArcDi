import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { LiveHarness, harnessStart } from '../../scripts/watch/LiveHarness.js';

const GRACE_MS = 300;
const POLL_MS = 20;
const TEST_TIMEOUT = { timeout: 20_000 };

const folder = mkdtempSync(join(tmpdir(), 'vivarcdi-harness-test-'));
const started: number[] = [];
after(() => {
  started.filter(alive).forEach((pid) => process.kill(pid, 'SIGKILL'));
  rmSync(folder, { recursive: true, force: true });
});

const STUBBORN = `
  process.on('SIGTERM', () => {});
  require('node:fs').writeFileSync(process.argv[1], process.ppid + ' ' + process.pid);
  setInterval(() => {}, 1000);
`;

const PARENT_OF_STUBBORN = `
  require('node:child_process').spawn(process.execPath, ['-e', ${JSON.stringify(STUBBORN)}, process.argv[1]], { stdio: 'inherit' });
  setInterval(() => {}, 1000);
`;

const SAVES_THEN_HANGS = `
  const fs = require('node:fs');
  const dir = process.argv[1];
  fs.mkdirSync(dir + '/screenshots', { recursive: true });
  fs.writeFileSync(dir + '/screenshots/tabs.png', 'a screenshot');
  fs.writeFileSync(dir + '/vivaldi.log', 'a log line');
  fs.writeFileSync(process.argv[2], 'ready');
  setInterval(() => {}, 1000);
`;

const WAITS_FOR_FLAG = `
  const fs = require('node:fs');
  fs.writeFileSync(process.argv[1], String(process.pid));
  setInterval(() => {
    if (fs.existsSync(process.argv[2])) process.exit(0);
  }, 20);
`;

function harness(script: string, reportDir = join(folder, 'unused')): LiveHarness {
  return new LiveHarness({ command: process.execPath, args: ['-e', script], cwd: folder, reportDir, graceMs: GRACE_MS });
}

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function until(condition: () => boolean): Promise<void> {
  while (!condition()) {
    await delay(POLL_MS);
  }
}

async function pidsIn(file: string): Promise<number[]> {
  await until(() => existsSync(file) && readFileSync(file, 'utf8').includes(' '));
  const pids = readFileSync(file, 'utf8').split(' ').map(Number);
  started.push(...pids);
  return pids;
}

test('stops the harness and its processes at the time limit', TEST_TIMEOUT, async () => {
  const file = join(folder, 'pids');
  const limit = new AbortController();
  const running = harness(PARENT_OF_STUBBORN).run([file], limit.signal);
  const pids = await pidsIn(file);

  limit.abort();
  await running;
  await until(() => !pids.some(alive));

  assert.equal(pids.length, 2);
});

test('keeps the saved files at the time limit', TEST_TIMEOUT, async () => {
  const reportDir = join(folder, 'live');
  const ready = join(folder, 'ready');
  mkdirSync(reportDir);
  writeFileSync(join(reportDir, 'report.json'), 'left by an earlier run');
  const limit = new AbortController();
  const running = harness(SAVES_THEN_HANGS, reportDir).run([reportDir, ready], limit.signal);
  await until(() => existsSync(ready));

  limit.abort();
  await running;

  assert.equal(readFileSync(join(reportDir, 'screenshots', 'tabs.png'), 'utf8'), 'a screenshot');
  assert.equal(readFileSync(join(reportDir, 'vivaldi.log'), 'utf8'), 'a log line');
  assert.equal(existsSync(join(reportDir, 'report.json')), false);
});

test('a signal to the watch stops the harness processes before the watch ends', TEST_TIMEOUT, async () => {
  const file = join(folder, 'signalled-pids');
  const source = pathToFileURL(join(import.meta.dirname, '../../scripts/watch/LiveHarness.ts')).href;
  const command = { command: process.execPath, args: ['-e', PARENT_OF_STUBBORN], cwd: folder, reportDir: join(folder, 'unused'), graceMs: GRACE_MS };
  const watch = join(folder, 'watch.mjs');
  writeFileSync(watch, [
    `import { LiveHarness } from ${JSON.stringify(source)};`,
    `await new LiveHarness(${JSON.stringify(command)}).run([${JSON.stringify(file)}], new AbortController().signal);`,
  ].join('\n'));
  const child = spawn(process.execPath, ['--import', import.meta.resolve('tsx'), watch], { stdio: 'inherit' });
  const exited = new Promise<NodeJS.Signals | null>((resolve) => child.once('exit', (_code, signal) => resolve(signal)));
  const pids = await pidsIn(file);

  child.kill('SIGTERM');
  const signal = await exited;
  await until(() => !pids.some(alive));

  assert.equal(signal, 'SIGTERM');
});

test('starts npm through its bundled CLI on Windows', () => {
  const execPath = join('C:', 'Program Files', 'nodejs', 'node.exe');
  const scenario = 'extension popup opens';
  const start = harnessStart('npm', ['run', '-s', 'live', '--', '--only', scenario], execPath, 'win32');

  assert.equal(start.command, execPath);
  assert.equal(start.args[0], join(dirname(execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js'));
  assert.deepEqual(start.args.slice(1), ['run', '-s', 'live', '--', '--only', scenario]);
});

test('starts npm itself on POSIX', () => {
  const start = harnessStart('npm', ['run', '-s', 'live', '--'], '/usr/local/bin/node', 'linux');

  assert.deepEqual(start, { command: 'npm', args: ['run', '-s', 'live', '--'] });
});

test('stops the group with taskkill on Windows instead of a signal', TEST_TIMEOUT, async () => {
  const pidFile = join(folder, 'windows-pid');
  const flag = join(folder, 'windows-stop');
  const calls: Array<{ command: string; args: string[] }> = [];
  const command = { command: process.execPath, args: ['-e', WAITS_FOR_FLAG], cwd: folder, reportDir: join(folder, 'unused'), graceMs: GRACE_MS };
  const limit = new AbortController();
  const originalKill = process.kill.bind(process);
  const groupSignals: number[] = [];
  process.kill = (pid: number, signal?: string | number): true => {
    if (pid < 0) {
      groupSignals.push(pid);
      return true;
    }
    if (signal === undefined) {
      originalKill(pid);
    } else {
      originalKill(pid, signal);
    }
    return true;
  };
  try {
    const windows = new LiveHarness(command, 'win32', async (name, args): Promise<void> => {
      calls.push({ command: name, args });
      writeFileSync(flag, 'stop');
    });
    const running = windows.run([pidFile, flag], limit.signal);
    await until(() => existsSync(pidFile));
    const pid = Number(readFileSync(pidFile, 'utf8'));
    started.push(pid);

    limit.abort();
    await running;

    assert.deepEqual(groupSignals, []);
    assert.deepEqual(calls, [{ command: 'taskkill', args: ['/T', '/F', '/PID', String(pid)] }]);
  } finally {
    process.kill = originalKill;
  }
});
