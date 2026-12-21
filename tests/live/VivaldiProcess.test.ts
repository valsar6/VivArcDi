import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ProfileDirectory } from '../../scripts/live/ProfileDirectory.js';
import { FIRST_LAUNCH_TIMEOUT_MS, removeStaleFiles, spawnVivaldi, VivaldiProcess } from '../../scripts/live/VivaldiProcess.js';
import { ProfileProcesses } from '../../scripts/live/ProfileProcesses.js';
import { FakeChild, fakeProcessTable, tempDir, writeJson } from './fakes.js';
import type { FakeProcessRow } from './fakes.js';

const PORT = 53211;

async function labProfile(): Promise<ProfileDirectory> {
  const fixture = join(tempDir(), 'Preferences.json');
  writeJson(fixture, { vivaldi: { tabs: { bar: { position: 1 } } } });
  return ProfileDirectory.temporary(fixture);
}

test('harness starts Vivaldi on a temporary profile and a local port', async () => {
  const profile = await labProfile();
  const child = new FakeChild();
  const calls: Array<{ command: string; args: string[] }> = [];

  const vivaldi = await VivaldiProcess.start('/lab/Vivaldi', profile.path, (command, args) => {
    calls.push({ command, args });
    writeFileSync(join(profile.path, 'DevToolsActivePort'), `${PORT}\n/devtools/browser/abc\n`);
    return child;
  });

  assert.ok(profile.path.startsWith(tmpdir()));
  assert.equal(calls[0]?.command, '/lab/Vivaldi');
  assert.ok(calls[0]?.args.includes(`--user-data-dir=${profile.path}`));
  assert.ok(calls[0]?.args.includes('--remote-debugging-port=0'));
  assert.ok(calls[0]?.args.includes('--remote-debugging-address=127.0.0.1'));
  assert.ok(calls[0]?.args.includes('--remote-allow-origins=http://127.0.0.1'));
  assert.ok(calls[0]?.args.includes('--password-store=basic'));
  assert.equal(vivaldi.endpoint, `http://127.0.0.1:${PORT}`);
  await profile.remove();
});

test('stops only the process it started, politely first', async () => {
  const profile = await labProfile();
  const child = new FakeChild();
  const vivaldi = await VivaldiProcess.start('/lab/Vivaldi', profile.path, () => {
    writeFileSync(join(profile.path, 'DevToolsActivePort'), `${PORT}\n`);
    return child;
  });

  await vivaldi.stop();

  assert.deepEqual(child.signals, ['SIGTERM']);
  await profile.remove();
});

test('fails when Vivaldi exits before opening the port', async () => {
  const profile = await labProfile();
  const child = new FakeChild();
  child.exitCode = 1;

  await assert.rejects(VivaldiProcess.start('/lab/Vivaldi', profile.path, () => child), /exited with code 1/);
  await profile.remove();
});

test('seeds the lab profile with the fixture preferences', async () => {
  const profile = await labProfile();

  const preferences = JSON.parse(readFileSync(join(profile.path, 'Default', 'Preferences'), 'utf8')) as object;

  assert.deepEqual(preferences, { vivaldi: { tabs: { bar: { position: 1 } } } });
  await profile.remove();
  assert.equal(existsSync(profile.path), false);
});

test('harness refuses a directory that holds a profile', async () => {
  const fixture = join(tempDir(), 'Preferences.json');
  writeJson(fixture, {});
  const withLocalState = tempDir();
  writeFileSync(join(withLocalState, 'Local State'), '{}');
  const withPreferences = tempDir();
  mkdirSync(join(withPreferences, 'Default'));
  writeFileSync(join(withPreferences, 'Default', 'Preferences'), '{}');
  const home = tempDir();
  const userRoot = join(home, '.config', 'vivaldi');

  await assert.rejects(ProfileDirectory.at(withLocalState, fixture, []), /already holds a Vivaldi profile/);
  await assert.rejects(ProfileDirectory.at(withPreferences, fixture, []), /already holds a Vivaldi profile/);
  await assert.rejects(ProfileDirectory.at(join(userRoot, 'Lab'), fixture, [userRoot]), /belongs to a Vivaldi profile/);
  assert.equal(readFileSync(join(withPreferences, 'Default', 'Preferences'), 'utf8'), '{}');
});

test('passes the extra flags of the launch to Vivaldi', async () => {
  const profile = await labProfile();
  let args: string[] = [];

  await VivaldiProcess.start(
    '/lab/Vivaldi',
    profile.path,
    (_command, given) => {
      args = given;
      writeFileSync(join(profile.path, 'DevToolsActivePort'), `${PORT}\n`);
      return new FakeChild();
    },
    { flags: ['--no-sandbox', '--load-extension=/a,/b'] },
  );

  assert.ok(args.includes('--no-sandbox'));
  assert.ok(args.includes('--load-extension=/a,/b'));
  assert.equal(VivaldiProcess.flags(profile.path).some((flag) => flag.startsWith('--load-extension')), false);
  await profile.remove();
});

test("redirects the child's stdout and stderr to the log file", () => {
  const log = join(tempDir(), 'nested', 'vivaldi.log');

  const child = spawnVivaldi(log)(process.execPath, ['-e', "console.log('out-line'); console.error('err-line')"]);

  return new Promise<void>((resolve) => {
    child.once('exit', () => {
      const text = readFileSync(log, 'utf8');
      assert.ok(text.includes('out-line'));
      assert.ok(text.includes('err-line'));
      resolve();
    });
  });
});

test('onExit tells the listener only when stop() did not cause the exit', async () => {
  const profile = await labProfile();
  const started = async (child: FakeChild): Promise<VivaldiProcess> =>
    VivaldiProcess.start('/lab/Vivaldi', profile.path, () => {
      writeFileSync(join(profile.path, 'DevToolsActivePort'), `${PORT}\n`);
      return child;
    });
  const crashed = new FakeChild();
  const stopped = new FakeChild();
  const heard: Array<[number | null, NodeJS.Signals | null]> = [];
  const quiet: unknown[] = [];

  const vivaldi = await started(crashed);
  vivaldi.onExit((code, signal) => heard.push([code, signal]));
  crashed.exit(null, 'SIGSEGV');
  const other = await started(stopped);
  other.onExit((code, signal) => quiet.push([code, signal]));
  await other.stop();

  assert.deepEqual(heard, [[null, 'SIGSEGV']]);
  assert.deepEqual(quiet, []);
  assert.equal(vivaldi.pid, 4242);
  await profile.remove();
});

test('every launch uses the mock keychain', () => {
  assert.ok(VivaldiProcess.flags('/profile').includes('--use-mock-keychain'));
});

test('deletes the port file and the singleton files a reused profile holds before it starts', async () => {
  const profile = tempDir();
  for (const name of ['DevToolsActivePort', 'SingletonLock', 'SingletonSocket', 'SingletonCookie', 'Local State']) {
    writeFileSync(join(profile, name), 'old');
  }
  let seen: string[] = [];

  await VivaldiProcess.start('/lab/Vivaldi', profile, () => {
    seen = readdirSync(profile);
    writeFileSync(join(profile, 'DevToolsActivePort'), `${PORT}\n`);
    return new FakeChild();
  });

  assert.deepEqual(seen, ['Local State']);
});

test('removeStaleFiles accepts a profile folder that does not exist', async () => {
  await removeStaleFiles(join(tempDir(), 'missing'));
});

test('reports the wait of a start that never opens the port', async () => {
  const profile = tempDir();
  const child = new FakeChild();

  await assert.rejects(VivaldiProcess.start('/lab/Vivaldi', profile, () => child, { timeoutMs: 300 }), /within 0 seconds/);
  assert.deepEqual(child.signals, ['SIGKILL']);
  assert.ok(FIRST_LAUNCH_TIMEOUT_MS >= 120_000);
});

function profileRows(profile: string, pid: number): FakeProcessRow[] {
  return [
    { pid, parent: 1, started: '22:59:18', command: `vivaldi --user-data-dir=${profile}` },
    { pid: pid + 1, parent: pid, started: '22:59:19', command: `vivaldi --type=crashpad-handler --database=${profile}/Crashpad` },
    { pid: pid + 2, parent: pid, started: '22:59:20', command: `vivaldi --type=renderer --user-data-dir=${profile}` },
    { pid: 9000, parent: 1, started: '21:00:00', command: 'vivaldi --user-data-dir=/elsewhere' },
  ];
}

async function startedOn(profile: string, child: FakeChild, processes: ProfileProcesses): Promise<VivaldiProcess> {
  return VivaldiProcess.start(
    '/lab/Vivaldi',
    profile,
    () => {
      writeFileSync(join(profile, 'DevToolsActivePort'), `${PORT}\n`);
      return child;
    },
    { processes },
  );
}

test('a relaunch that exits early lists the processes on the profile', async () => {
  const profile = tempDir();
  const child = new FakeChild();
  child.exitCode = 0;
  const table = fakeProcessTable([
    { pid: 2744, parent: 1, started: '22:59:18', command: `vivaldi --user-data-dir=${profile}` },
    { pid: 3000, parent: 1, started: '22:00:00', command: 'vivaldi --user-data-dir=/elsewhere' },
  ]);

  await assert.rejects(
    VivaldiProcess.start('/lab/Vivaldi', profile, () => child, { processes: new ProfileProcesses(profile, 'linux', table.run, table.signal) }),
    new Error('Vivaldi exited with code 0 before opening the debugging port; processes on the lab profile: 2744 browser started 22:59:18'),
  );
});

test('the end of a run stops every process of the lab Vivaldi', async () => {
  const profile = tempDir();
  const windowsChild = new FakeChild();
  const windowsTable = fakeProcessTable(profileRows(profile, windowsChild.pid ?? 0));
  const order: string[] = [];
  const windowsRun: typeof windowsTable.run = async (command, args) => {
    const output = await windowsTable.run(command, args);
    if (command === 'taskkill') {
      order.push(`taskkill after ${windowsChild.signals.length} signals`);
      windowsChild.exitCode = 0;
      windowsChild.exit(0, null);
    }
    return output;
  };
  const onWindows = await startedOn(profile, windowsChild, new ProfileProcesses(profile, 'win32', windowsRun, windowsTable.signal));

  const windowsCount = await onWindows.stop();

  assert.deepEqual(order, ['taskkill after 0 signals']);
  assert.deepEqual(windowsChild.signals, []);
  assert.equal(windowsTable.rows.filter((row) => row.pid !== 9000).length, 0);
  assert.equal(windowsCount, 3);

  const linuxChild = new FakeChild();
  const linuxTable = fakeProcessTable(profileRows(profile, linuxChild.pid ?? 0));
  const signalled: string[] = [];
  const signal = (pid: number, name: NodeJS.Signals): void => {
    signalled.push(`${pid} ${name}`);
    linuxTable.signal(pid, name);
  };
  const onLinux = await startedOn(profile, linuxChild, new ProfileProcesses(profile, 'linux', linuxTable.run, signal));

  const linuxCount = await onLinux.stop();

  assert.deepEqual(linuxChild.signals, ['SIGTERM']);
  assert.deepEqual(signalled, ['4242 SIGTERM', '4243 SIGTERM', '4244 SIGTERM']);
  assert.deepEqual(linuxTable.rows.map((row) => row.pid), [9000]);
  assert.equal(linuxCount, 3);
});
