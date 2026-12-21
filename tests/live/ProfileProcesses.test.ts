import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ProfileProcesses } from '../../scripts/live/ProfileProcesses.js';
import { fakeProcessTable } from './fakes.js';
import type { FakeProcessRow } from './fakes.js';

const WINDOWS_PROFILE = 'C:\\Users\\runneradmin\\AppData\\Local\\Temp\\vivarcdi-live-x';
const WINDOWS_PROFILE_UPPER = 'C:\\Users\\RUNNER~1\\AppData\\Local\\Temp\\vivarcdi-live-x';
const LINUX_PROFILE = '/tmp/vivarcdi-live-x';
const POLL_MS = 1;
const WAIT_MS = 20;

function rowsOn(profile: string, other: string): FakeProcessRow[] {
  return [
    { pid: 100, parent: 1, started: '22:50:01', command: `vivaldi --user-data-dir=${profile} --remote-debugging-port=0` },
    { pid: 101, parent: 100, started: '22:50:02', command: `vivaldi --type=renderer --user-data-dir=${profile} --lang=en` },
    { pid: 102, parent: 100, started: '22:50:03', command: `vivaldi --type=crashpad-handler --database=${profile}/Crashpad` },
    { pid: 200, parent: 1, started: '22:51:00', command: `vivaldi --user-data-dir=${other}` },
    { pid: 300, parent: 1, started: '22:52:00', command: 'vivaldi' },
  ];
}

test('the process listing keeps only the lab profile', async () => {
  const expected = [
    { pid: 100, type: 'browser', started: '22:50:01' },
    { pid: 101, type: 'renderer', started: '22:50:02' },
    { pid: 102, type: 'crashpad-handler', started: '22:50:03' },
  ];

  const windows = fakeProcessTable(rowsOn(WINDOWS_PROFILE_UPPER, 'C:\\Temp\\other'));
  const onWindows = await new ProfileProcesses(WINDOWS_PROFILE_UPPER.toLowerCase(), 'win32', windows.run).list();
  const linux = fakeProcessTable(rowsOn(LINUX_PROFILE, '/tmp/other'));
  const onLinux = await new ProfileProcesses(LINUX_PROFILE, 'linux', linux.run).list();

  assert.deepEqual(onWindows, expected);
  assert.deepEqual(onLinux, expected);
  assert.equal(windows.commands[0]?.startsWith('powershell.exe -NoProfile -Command '), true);
  assert.equal(linux.commands[0], 'ps -axww -o pid=,lstart=,command=');
});

test('the process listing is exact in case on Linux', async () => {
  const table = fakeProcessTable(rowsOn(LINUX_PROFILE.toUpperCase(), '/tmp/other'));

  assert.deepEqual(await new ProfileProcesses(LINUX_PROFILE, 'darwin', table.run).list(), []);
});

test('stopTree runs taskkill on the tree and ignores a process already gone', async () => {
  const table = fakeProcessTable(rowsOn(WINDOWS_PROFILE, 'C:\\Temp\\other'));
  const processes = new ProfileProcesses(WINDOWS_PROFILE, 'win32', table.run, table.signal);

  await processes.stopTree(100);

  assert.ok(table.commands.includes('taskkill /T /F /PID 100'));
  assert.deepEqual(table.rows.map((row) => row.pid), [200, 300]);
  const failing = new ProfileProcesses(WINDOWS_PROFILE, 'win32', async () => {
    throw new Error('not found');
  });
  await failing.stopTree(5);
});

test('kill signals every process it is given', () => {
  const table = fakeProcessTable(rowsOn(LINUX_PROFILE, '/tmp/other'));
  const processes = new ProfileProcesses(LINUX_PROFILE, 'linux', table.run, table.signal);

  processes.kill([{ pid: 101, type: 'renderer', started: '22:50:02' }], 'SIGTERM');

  assert.equal(table.rows.some((row) => row.pid === 101), false);
});

test('waitUntilFree returns nothing once the rows go', async () => {
  const table = fakeProcessTable(rowsOn(LINUX_PROFILE, '/tmp/other'));
  const processes = new ProfileProcesses(LINUX_PROFILE, 'linux', table.run, table.signal);
  setTimeout(() => {
    table.rows = table.rows.filter((row) => row.pid >= 200);
  }, POLL_MS * 3);

  assert.deepEqual(await processes.waitUntilFree(WAIT_MS * 10, POLL_MS), []);
});

test('waitUntilFree returns the processes left when the wait ends', async () => {
  const table = fakeProcessTable(rowsOn(LINUX_PROFILE, '/tmp/other'));
  const processes = new ProfileProcesses(LINUX_PROFILE, 'linux', table.run, table.signal);

  const left = await processes.waitUntilFree(WAIT_MS, POLL_MS);

  assert.deepEqual(left.map((row) => row.pid), [100, 101, 102]);
});

test('describe lists pid, type and start time, or none', () => {
  const processes = new ProfileProcesses(LINUX_PROFILE, 'linux', async () => '');

  assert.equal(
    processes.describe([
      { pid: 100, type: 'browser', started: '22:50:01' },
      { pid: 1356, type: 'renderer', started: '22:50:22' },
    ]),
    '100 browser started 22:50:01; 1356 renderer started 22:50:22',
  );
  assert.equal(processes.describe([]), 'none');
});
