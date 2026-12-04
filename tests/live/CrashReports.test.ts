import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CrashReports, type CrashReportOptions } from '../../scripts/live/CrashReports.js';
import { tempDir } from './fakes.js';

const WINDOW_START = 1_000_000;
const WINDOW_END = 2_000_000;
const INSIDE = 1_500;
const OUTSIDE = 10;
const LAB_PID = 4242;
const OTHER_PID = 58219;

function put(path: string, seconds: number, pid: number = LAB_PID): string {
  mkdirSync(join(path, '..'), { recursive: true });
  writeFileSync(path, `{"app_name":"Vivaldi"}\n{"pid":${pid},"procName":"Vivaldi"}`);
  utimesSync(path, seconds, seconds);
  return path;
}

function optionsFor(root: string, platform: NodeJS.Platform): CrashReportOptions {
  return {
    profileDir: join(root, 'profile'),
    platform,
    homeDir: join(root, 'home'),
    systemReportsDir: join(root, 'system'),
    processName: 'Vivaldi',
    windowStart: WINDOW_START,
    windowEnd: WINDOW_END,
    destination: join(root, 'crashes'),
    pid: LAB_PID,
  };
}

test('harness keeps the crash report of a crashed browser', async () => {
  const root = tempDir();
  const inside = put(join(root, 'profile', 'Crashpad', 'pending', 'in.dmp'), INSIDE);
  put(join(root, 'profile', 'Crashpad', 'completed', 'old.dmp'), OUTSIDE);
  const reports = join(root, 'home', 'Library', 'Logs', 'DiagnosticReports');
  put(join(reports, 'Vivaldi-2026-12-04-142606.ips'), INSIDE);
  put(join(reports, 'Safari-2026-12-04-142606.ips'), INSIDE);

  const copied = await CrashReports.collect(optionsFor(root, 'darwin'));

  assert.equal(copied.length, 2);
  assert.ok(copied.every((path) => path.startsWith(join(root, 'crashes'))));
  assert.ok(copied.some((path) => path.endsWith('in.dmp')));
  assert.ok(copied.some((path) => path.endsWith('Vivaldi-2026-12-04-142606.ips')));
  assert.ok(!copied.some((path) => path.includes('old.dmp') || path.includes('Safari')));
  assert.ok(existsSync(inside));
});

test('skips the macOS diagnostic reports on Debian', async () => {
  const root = tempDir();
  put(join(root, 'profile', 'Crash Reports', 'pending', 'in.dmp'), INSIDE);
  put(join(root, 'home', 'Library', 'Logs', 'DiagnosticReports', 'Vivaldi-1.ips'), INSIDE);
  put(join(root, 'system', 'Vivaldi-2.ips'), INSIDE);

  const copied = await CrashReports.collect(optionsFor(root, 'linux'));

  assert.equal(copied.length, 1);
  assert.ok(copied[0]?.endsWith('in.dmp'));
});

test('returns an empty list and does not throw when nothing matches', async () => {
  const root = tempDir();

  assert.deepEqual(await CrashReports.collect(optionsFor(root, 'darwin')), []);
  assert.deepEqual(await CrashReports.collect(optionsFor(root, 'linux')), []);
});

test('waits for a crash report that appears late', async () => {
  const root = tempDir();
  const slept: number[] = [];
  let clock = WINDOW_START;
  const sleep = async (ms: number): Promise<void> => {
    slept.push(ms);
    clock += ms;
    if (slept.length === 3) {
      put(join(root, 'home', 'Library', 'Logs', 'DiagnosticReports', 'Vivaldi-late.ips'), INSIDE);
    }
  };

  const copied = await CrashReports.collect(optionsFor(root, 'darwin'), { since: clock, now: () => clock, sleep });

  assert.equal(copied.length, 1);
  assert.ok(copied[0]?.endsWith('Vivaldi-late.ips'));
  assert.deepEqual(slept, [500, 500, 500]);
});

test('stops waiting at the limit when no crash report appears', async () => {
  const root = tempDir();
  let clock = WINDOW_START;
  const sleep = async (ms: number): Promise<void> => void (clock += ms);

  const copied = await CrashReports.collect(optionsFor(root, 'darwin'), { since: clock, now: () => clock, sleep, limitMs: 2000 });

  assert.deepEqual(copied, []);
  assert.equal(clock, WINDOW_START + 2000);
});

test('ignores a diagnostic report of another process that macOS touched during the run', async () => {
  const root = tempDir();
  const reports = join(root, 'home', 'Library', 'Logs', 'DiagnosticReports');
  put(join(reports, 'Vivaldi-2026-12-04-152248.ips'), INSIDE, OTHER_PID);
  put(join(reports, 'Vivaldi-2026-12-04-200305.ips'), INSIDE);

  const copied = await CrashReports.collect(optionsFor(root, 'darwin'));

  assert.equal(copied.length, 1);
  assert.ok(copied[0]?.endsWith('Vivaldi-2026-12-04-200305.ips'));
});

test('keeps no diagnostic report when the lab browser pid is unknown', async () => {
  const root = tempDir();
  put(join(root, 'home', 'Library', 'Logs', 'DiagnosticReports', 'Vivaldi-1.ips'), INSIDE);

  assert.deepEqual(await CrashReports.collect({ ...optionsFor(root, 'darwin'), pid: undefined }), []);
});
