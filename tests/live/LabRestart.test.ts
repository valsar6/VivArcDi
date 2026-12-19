import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appendFileSync, mkdirSync, readdirSync, readFileSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { CdpConnection } from '../../scripts/live/cdp/CdpConnection.js';
import { Cleanup } from '../../scripts/live/Cleanup.js';
import { LiveRun } from '../../scripts/live/LiveRun.js';
import type { LiveRunParts } from '../../scripts/live/LiveRun.js';
import { Report } from '../../scripts/live/Report.js';
import type { CheckResult } from '../../scripts/live/Report.js';
import type { Check } from '../../scripts/live/Session.js';
import type { LabControl, ProfileWatch } from '../../scripts/live/LabRestart.js';
import { VivaldiProcess } from '../../scripts/live/VivaldiProcess.js';
import { consoleEvent, FakeChild, fakeCdp, tempDir } from './fakes.js';
import type { FakeSocket } from './fakes.js';
import type { CdpParams } from '../../scripts/live/cdp/CdpConnection.js';

const ACTIVE = '0.59.0 active on Vivaldi 8.3 (selectors 8.1, modules: peek)';
const PAYLOAD_URL = 'http://127.0.0.1:2/';
const WINDOW_WORDS = 'inner 1260x1004, outer 1260x1004, #browser x=0 y=0 1260x1004';
const GRACE_MS = 100;
const BASE = Date.now();
const FIRST_PID = 900_001;

interface Launch {
  args: string[];
  command: string;
  child: FakeChild;
}

interface Rig {
  run: LiveRun;
  dir: string;
  profile: string;
  launches: Launch[];
  sockets: FakeSocket[];
  events: string[];
  clock: { now: number };
}

interface RigOptions {
  quitEnds?: boolean;
  failAttachAt?: number;
  platform?: NodeJS.Platform;
  /** Polls of the restored window that find no #browser before it appears; Infinity for never. */
  missingPolls?: number;
  interfaceWaitMs?: number;
  stopCount?: number;
  profileProcesses?: ProfileWatch;
  profileWaitMs?: number;
}

function evaluated(params: CdpParams, polls: { count: number }, missingPolls: number): CdpParams {
  const expression = String(params['expression']);
  if (expression.includes('import(')) {
    return { result: { type: 'string', value: 'loaded' } };
  }
  if (expression.includes('querySelector')) {
    polls.count++;
    return { result: { type: 'boolean', value: polls.count > missingPolls } };
  }
  return {};
}

function rig(checks: () => Check[], options: RigOptions = {}): Rig {
  const { quitEnds = true, failAttachAt, platform, missingPolls = 0, interfaceWaitMs, stopCount, profileProcesses, profileWaitMs } = options;
  const dir = tempDir();
  const profile = tempDir();
  const log = join(dir, 'vivaldi.log');
  const launches: Launch[] = [];
  const sockets: FakeSocket[] = [];
  const events: string[] = [];
  const clock = { now: BASE };
  const spawner = (command: string, args: string[]): FakeChild => {
    const child = new FakeChild();
    child.pid = FIRST_PID + launches.length;
    launches.push({ command, args, child });
    appendFileSync(log, `output of launch ${launches.length}\n`);
    writeFileSync(join(profile, 'DevToolsActivePort'), `${1000 + launches.length}\n`);
    return child;
  };
  const parts: LiveRunParts = {
    prepareLab: async () => ({ executable: '/lab/Vivaldi', vivaldiVersion: '8.3.4191.44', resourcesDir: '/lab/r', labDir: '/lab' }),
    deployPayload: async () => undefined,
    servePayload: async () => {
      events.push('payload served');
      return { url: PAYLOAD_URL, close: async () => void events.push('payload closed') };
    },
    createProfile: async () => {
      events.push('profile created');
      return { path: profile, remove: async () => void events.push('profile removed') };
    },
    launch: async (executable, path) => {
      events.push('launch');
      const process = await VivaldiProcess.start(executable, path, spawner, { flags: ['--no-sandbox'] });
      if (stopCount === undefined) {
        return process;
      }
      return {
        endpoint: process.endpoint,
        pid: process.pid,
        onExit: (listener): void => process.onExit(listener),
        quit: (close, graceMs) => process.quit(close, graceMs),
        stop: async (): Promise<number> => {
          await process.stop();
          return stopCount;
        },
      };
    },
    attach: async (): Promise<CdpConnection> => {
      if (failAttachAt === sockets.length + 1) {
        throw new Error('No window.html target');
      }
      const owner = launches.length;
      const polls = { count: 0 };
      const made = fakeCdp((method, params) => {
        if (method === 'Runtime.evaluate') {
          return evaluated(params, polls, missingPolls);
        }
        if (method === 'Runtime.enable') {
          events.push(`active line ${owner}`);
          queueMicrotask(() => made.socket.emit('Runtime.consoleAPICalled', consoleEvent('info', '[VivArcDi]', ACTIVE)));
        }
        if (method === 'Browser.close' && quitEnds) {
          const child = launches[owner - 1]?.child as FakeChild;
          child.exitCode = 0;
          child.exit(0, null);
        }
        return {};
      });
      sockets.push(made.socket);
      return made.cdp;
    },
    labWindow: () => ({
      pin: async (): Promise<boolean> => {
        events.push(`pin ${launches.length}`);
        return true;
      },
      inner: async () => ({ width: 1260, height: 1004 }),
      describe: async () => WINDOW_WORDS,
    }),
    pinExtensions: async () => void events.push(`extensions ${launches.length}`),
    catalog: async () => ({ version: '8.1', selectors: { browser: '#browser' } }),
    checks,
    report: new Report(dir),
    browserLog: log,
    payloadVersion: '0.59.0',
    now: () => clock.now,
    quitGraceMs: GRACE_MS,
    ...(platform === undefined ? {} : { platform }),
    ...(interfaceWaitMs === undefined ? {} : { interfaceWaitMs }),
    ...(profileProcesses === undefined ? {} : { profileProcesses: () => profileProcesses }),
    ...(profileWaitMs === undefined ? {} : { profileWaitMs }),
  };
  return { run: new LiveRun(parts, new Cleanup()), dir, profile, launches, sockets, events, clock };
}

function evaluations(socket: FakeSocket): string[] {
  return socket.sent.filter((message) => message.method === 'Runtime.evaluate').map((message) => String(message.params['expression']));
}

function restarting(times: number, seen: unknown[] = []): () => Check[] {
  return () => [
    {
      run: async (session, control): Promise<CheckResult[]> => {
        for (let index = 0; index < times; index++) {
          seen.push(await (control as LabControl).restart());
          seen.push(session.driver);
        }
        return [{ name: 'after the restart', outcome: 'pass', detail: '' }];
      },
    },
  ];
}

test('a restart launches Vivaldi on the same profile with the same flags', async () => {
  const made = rig(restarting(1));

  assert.equal(await made.run.run(), 0);

  assert.equal(made.launches.length, 2);
  const [first, second] = made.launches as [Launch, Launch];
  assert.equal(second.command, first.command);
  assert.deepEqual(second.args, first.args);
  assert.ok(second.args.includes(`--user-data-dir=${made.profile}`));
  assert.ok(second.args.includes('--no-sandbox'));
  assert.notEqual(first.child.exitCode, null);
});

test('a restart injects the payload, waits for the new active line and returns a driver', async () => {
  const seen: unknown[] = [];
  const made = rig(restarting(1, seen));

  await made.run.run();

  const [returned, current] = seen;
  assert.ok(returned);
  assert.equal(current, returned);
  const [, second] = made.sockets as [FakeSocket, FakeSocket];
  const imports = evaluations(second).filter((expression) => expression.includes('import('));
  assert.equal(imports.length, 1);
  assert.match(imports[0] ?? '', /import\(new URL\("vivarcdi\/loader\.js", location\.href\)\.href\)/);
  assert.doesNotMatch(imports[0] ?? '', /127\.0\.0\.1/);
  const order = made.events.filter((event) => /^(active line|pin|extensions) 2$/.test(event));
  assert.deepEqual(order, ['active line 2', 'pin 2', 'extensions 2']);
});

test('a restart keeps the profile, the server, the report and one browser log', async () => {
  const made = rig(restarting(1));

  await made.run.run();

  assert.equal(made.events.filter((event) => event === 'profile created').length, 1);
  assert.equal(made.events.filter((event) => event === 'payload served').length, 1);
  assert.equal(readFileSync(join(made.dir, 'vivaldi.log'), 'utf8'), 'output of launch 1\noutput of launch 2\n');
  const report = JSON.parse(readFileSync(join(made.dir, 'report.json'), 'utf8')) as { browserLog: string; results: unknown[] };
  assert.equal(report.browserLog, join(made.dir, 'vivaldi.log'));
  assert.equal(report.results.length, 1);
  assert.match(readFileSync(join(made.dir, 'report.md'), 'utf8'), /restart 1: Vivaldi relaunched on the same profile/);
});

test('a quit that does not end within the grace falls back and adds a note', async () => {
  const made = rig(restarting(1), { quitEnds: false });

  assert.equal(await made.run.run(), 0);

  const [first] = made.launches as [Launch, Launch];
  assert.deepEqual(first.child.signals, ['SIGTERM']);
  assert.match(readFileSync(join(made.dir, 'report.md'), 'utf8'), /restart 1: quit did not end within [\d.]+ s, used the signal stop on \d+ processes/);
});

test('a run restarts Vivaldi more than once and cleans up once', async () => {
  const made = rig(restarting(2));

  assert.equal(await made.run.run(), 0);

  const [first, second, third] = made.launches.map(({ child }) => child) as [FakeChild, FakeChild, FakeChild];
  assert.equal(made.launches.length, 3);
  assert.deepEqual([first.signals, second.signals, third.signals], [[], [], ['SIGTERM']]);
  assert.equal(made.events.filter((event) => event === 'profile removed').length, 1);
  assert.equal(made.events.filter((event) => event === 'payload closed').length, 1);
  assert.match(readFileSync(join(made.dir, 'report.md'), 'utf8'), /restart 2: Vivaldi relaunched/);
});

test('a failed restart fails its check names the stage and the platform and writes the report', async () => {
  const made = rig(
    () => [
      { run: async (): Promise<CheckResult[]> => [{ name: 'before the restart', outcome: 'pass', detail: '' }] },
      {
        run: async (_session, control): Promise<CheckResult[]> => {
          await (control as LabControl).restart();
          return [];
        },
      },
    ],
    { failAttachAt: 2, platform: 'linux' },
  );

  assert.equal(await made.run.run(), 1);

  const report = JSON.parse(readFileSync(join(made.dir, 'report.json'), 'utf8')) as { results: Array<{ name: string; detail: string }> };
  assert.equal(report.results[0]?.name, 'before the restart');
  assert.match(report.results[1]?.detail ?? '', /restart failed at attach on linux: No window\.html target/);
  assert.equal(made.events.filter((event) => event === 'profile removed').length, 1);
  assert.deepEqual(made.launches[1]?.child.signals, ['SIGTERM']);
});

test('the crash reports of both processes are kept in one report', async () => {
  const made: Rig = rig(() => [
    {
      run: async (_session, control): Promise<CheckResult[]> => {
        const dumps = join(made.profile, process.platform === 'darwin' ? 'Crashpad' : 'Crash Reports', 'pending');
        mkdirSync(dumps, { recursive: true });
        const dump = (name: string, at: number): void => {
          writeFileSync(join(dumps, name), name);
          utimesSync(join(dumps, name), at / 1000, at / 1000);
        };
        dump('first.dmp', BASE + 100);
        made.clock.now = BASE + 1000;
        await (control as LabControl).restart();
        dump('second.dmp', BASE + 2000);
        made.clock.now = BASE + 3000;
        return [{ name: 'crashing', outcome: 'pass', detail: '' }];
      },
    },
  ]);

  await made.run.run();

  const copied = readdirSync(join(made.dir, 'crashes')).sort();
  assert.deepEqual(copied, ['0-first.dmp', '1-second.dmp']);
  const report = JSON.parse(readFileSync(join(made.dir, 'report.json'), 'utf8')) as { crashReports: string[] };
  assert.equal(report.crashReports.length, 2);
});

test('a restart starts the payload in the restored window without a reload', async () => {
  const made = rig(restarting(1));

  assert.equal(await made.run.run(), 0);

  const [first, second] = made.sockets as [FakeSocket, FakeSocket];
  assert.ok(first.methods().includes('Page.addScriptToEvaluateOnNewDocument'));
  assert.ok(first.methods().includes('Page.reload'));
  assert.ok(!second.methods().includes('Page.reload'));
  assert.ok(!second.methods().includes('Page.addScriptToEvaluateOnNewDocument'));
  assert.equal(evaluations(second).filter((expression) => expression.includes('import(')).length, 1);
});

test('a restart waits for the restored interface before it starts the payload', async () => {
  const made = rig(restarting(1), { missingPolls: 2 });

  assert.equal(await made.run.run(), 0);

  const [, second] = made.sockets as [FakeSocket, FakeSocket];
  const kinds = evaluations(second).map((expression) => (expression.includes('import(') ? 'import' : expression.includes('querySelector') ? 'poll' : 'other'));
  assert.deepEqual(kinds.filter((kind) => kind !== 'other').slice(0, 4), ['poll', 'poll', 'poll', 'import']);
  assert.match(evaluations(second).find((expression) => expression.includes('querySelector')) ?? '', /#browser/);
});

test('a restart fails at the stage interface when the window shows no interface', async () => {
  const made = rig(restarting(1), { missingPolls: Infinity, interfaceWaitMs: 300, platform: 'win32' });

  assert.equal(await made.run.run(), 1);

  const report = JSON.parse(readFileSync(join(made.dir, 'report.json'), 'utf8')) as { results: Array<{ detail: string }> };
  assert.match(report.results[0]?.detail ?? '', /restart failed at interface on win32: the restored window showed no #browser within 0\.3 s/);
  const [, second] = made.sockets as [FakeSocket, FakeSocket];
  assert.ok(!evaluations(second).some((expression) => expression.includes('import(')));
});

test('a quit past the grace stops every process of the lab Vivaldi and notes it', async () => {
  const made = rig(restarting(1), { quitEnds: false, stopCount: 3 });

  assert.equal(await made.run.run(), 0);

  assert.equal(made.launches.length, 2);
  assert.match(readFileSync(join(made.dir, 'report.md'), 'utf8'), /restart 1: quit did not end within [\d.]+ s, used the signal stop on 3 processes/);
});

test('a restart waits until no process runs on the lab profile', async () => {
  const calls: Array<[number, number]> = [];
  let events: string[] = [];
  const watch: ProfileWatch = {
    waitUntilFree: async (waitMs, pollMs) => {
      calls.push([waitMs, pollMs]);
      events.push(`waited ${calls.length}`);
      return [];
    },
    describe: () => '',
  };
  const made = rig(restarting(1), { profileProcesses: watch });
  events = made.events;

  assert.equal(await made.run.run(), 0);

  assert.deepEqual(calls[0], [10_000, 250]);
  const order = made.events.filter((event) => event === 'launch' || event === 'waited 1');
  assert.deepEqual(order, ['launch', 'waited 1', 'launch']);
});

test('a restart fails at quit and lists the processes left on the profile', async () => {
  const left = { pid: 1356, type: 'renderer', started: '22:50:22' };
  const watch: ProfileWatch = {
    waitUntilFree: async () => [left],
    describe: (processes) => processes.map(({ pid, type, started }) => `${pid} ${type} started ${started}`).join('; '),
  };
  const made = rig(restarting(1), { platform: 'win32', profileProcesses: watch, profileWaitMs: 10_000 });

  assert.equal(await made.run.run(), 1);

  const report = JSON.parse(readFileSync(join(made.dir, 'report.json'), 'utf8')) as { results: Array<{ detail: string }> };
  assert.match(report.results[0]?.detail ?? '', /restart failed at quit on win32: processes still on the lab profile after 10 s: 1356 renderer started 22:50:22/);
  assert.equal(made.launches.length, 1);
});
