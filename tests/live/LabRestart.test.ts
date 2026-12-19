import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appendFileSync, mkdirSync, readdirSync, readFileSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import type { CdpConnection } from '../../scripts/live/cdp/CdpConnection.js';
import { Cleanup } from '../../scripts/live/Cleanup.js';
import { LiveRun } from '../../scripts/live/LiveRun.js';
import type { LiveRunParts } from '../../scripts/live/LiveRun.js';
import { Report } from '../../scripts/live/Report.js';
import type { CheckResult } from '../../scripts/live/Report.js';
import type { Check } from '../../scripts/live/Session.js';
import type { LabControl } from '../../scripts/live/LabRestart.js';
import { PayloadInjector } from '../../scripts/live/PayloadInjector.js';
import { VivaldiProcess } from '../../scripts/live/VivaldiProcess.js';
import { consoleEvent, FakeChild, fakeCdp, tempDir } from './fakes.js';
import type { FakeSocket } from './fakes.js';

const ACTIVE = '0.59.0 active on Vivaldi 8.3 (selectors 8.1, modules: peek)';
const PAYLOAD_URL = 'http://127.0.0.1:2/';
const WINDOW_WORDS = 'inner 1260x1004, outer 1260x1004, #browser x=0 y=0 1260x1004';
const PAGE_STATE = '{"url":"chrome-error://chromewebdata/","readyState":"complete","scripts":3,"marked":0,"navigation":"navigate"}';
const PROBE_VALUE = '["chrome-extension://x/window.html","complete",0,3,true,"object","object","object","Vivaldi"]';
const PROBED_TARGETS = [
  { id: 'ABCDEF0123456789', type: 'app', url: 'chrome-extension://x/window.html', title: 'Vivaldi', webSocketDebuggerUrl: 'ws://probe-window' },
  { id: '1234567890ABCDEF', type: 'page', url: 'about:blank#112-restart', title: 'about:blank', webSocketDebuggerUrl: 'ws://probe-tab' },
];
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
  browsers: FakeSocket[];
  events: string[];
  probes: Array<{ url: string; socket: FakeSocket }>;
  clock: { now: number };
}

type NewWindow = 'active' | 'noisy' | 'dies' | 'late';

interface RigOptions {
  quitEnds?: boolean;
  failAttachAt?: number;
  platform?: NodeJS.Platform;
  newWindow?: NewWindow;
  activeWaitMs?: number;
  activeRetryMs?: number;
  probeWindow?: boolean;
  markers?: boolean;
  autoAttach?: 'sees' | 'misses';
}

const MARKER_NAME = '__vivarcdiLab';

function windowMarkers(owner: number, wanted: boolean): string {
  return wanted ? JSON.stringify([{ e: owner === 1 ? 'baseline marker' : 'new window marker' }]) : 'null';
}

function probeMarkers(wanted: boolean): string {
  return wanted ? JSON.stringify([{ e: 'sampled marker' }]) : 'null';
}

function probedTargets(wanted = false): typeof PROBED_TARGETS {
  return wanted ? PROBED_TARGETS : [];
}

function announceTrace(socket: FakeSocket): void {
  socket.emit('Runtime.executionContextCreated', { context: { id: 1 } });
  socket.emit('Runtime.executionContextCreated', { context: { id: 2 } });
  socket.emit('Runtime.executionContextDestroyed', { executionContextId: 1 });
  socket.emit('Page.frameNavigated', { frame: { id: 'f1', url: 'chrome-extension://x/window.html' } });
  socket.emit('Page.lifecycleEvent', { name: 'DOMContentLoaded' });
  socket.emit('Page.lifecycleEvent', { name: 'load' });
  socket.emit('Network.requestWillBeSent', { requestId: 'r1', request: { url: `${PAYLOAD_URL}loader.js` } });
  socket.emit('Network.requestWillBeSent', { requestId: 'r2', request: { url: 'https://example.org/other.js' } });
  socket.emit('Network.loadingFailed', { requestId: 'r1', errorText: 'net::ERR_BLOCKED_BY_CSP', blockedReason: 'csp' });
  socket.emit('Network.loadingFailed', { requestId: 'r2', errorText: 'net::ERR_OTHER' });
}

function announce(socket: FakeSocket, owner: number, newWindow: NewWindow, launches: Launch[]): void {
  const mode = owner === 2 ? newWindow : 'active';
  if (mode === 'noisy') {
    queueMicrotask(() => {
      announceTrace(socket);
      socket.emit('Runtime.consoleAPICalled', consoleEvent('error', 'Failed to load resource: net::ERR_FAILED'));
      socket.emit('Runtime.exceptionThrown', { exceptionDetails: { text: 'Uncaught', url: 'chrome-extension://x/boot.js', lineNumber: 7, exception: { description: 'TypeError: boom' } } });
    });
  } else if (mode === 'late') {
    return;
  } else if (mode === 'dies') {
    setTimeout(() => (launches[1]?.child as FakeChild).exit(1, null), 100);
  } else {
    queueMicrotask(() => socket.emit('Runtime.consoleAPICalled', consoleEvent('info', '[VivArcDi]', ACTIVE)));
  }
}

function injectionReplies(owner: number, newWindow: NewWindow, socket: () => FakeSocket): (method: string) => { identifier: string } | { reloaded: number } | null {
  let registrations = 0;
  return (method) => {
    if (method === 'Page.reload') {
      return { reloaded: owner };
    }
    if (method !== 'Page.addScriptToEvaluateOnNewDocument') {
      return null;
    }
    registrations++;
    if (newWindow === 'late' && owner === 2 && registrations === 2) {
      queueMicrotask(() => socket().emit('Runtime.consoleAPICalled', consoleEvent('info', '[VivArcDi]', ACTIVE)));
    }
    return { identifier: `script-${owner}-${registrations}` };
  };
}

function autoAttachParts(mode: RigOptions['autoAttach'], browsers: FakeSocket[]): Pick<LiveRunParts, 'browser' | 'earlyWaitMs'> {
  if (mode === undefined) {
    return {};
  }
  return {
    earlyWaitMs: 200,
    browser: async (): Promise<CdpConnection> => {
      const made = fakeCdp((method, params) => {
        if (method === 'Target.setAutoAttach' && params['waitForDebuggerOnStart'] === true && mode === 'sees') {
          queueMicrotask(() => {
            made.socket.emit('Target.attachedToTarget', { sessionId: 'tab-session', waitingForDebugger: true, targetInfo: { type: 'page', url: 'about:blank' } });
            made.socket.emit('Target.attachedToTarget', { sessionId: 'window-session', waitingForDebugger: true, targetInfo: { type: 'app', url: 'chrome-extension://x/window.html' } });
          });
        }
        return {};
      });
      browsers.push(made.socket);
      return made.cdp;
    },
  };
}

function rig(checks: () => Check[], options: RigOptions = {}): Rig {
  const { quitEnds = true, failAttachAt, platform, newWindow = 'active', activeWaitMs, activeRetryMs } = options;
  const dir = tempDir();
  const profile = tempDir();
  const log = join(dir, 'vivaldi.log');
  const launches: Launch[] = [];
  const sockets: FakeSocket[] = [];
  const browsers: FakeSocket[] = [];
  const events: string[] = [];
  const probes: Rig['probes'] = [];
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
    launch: (executable, path) => VivaldiProcess.start(executable, path, spawner, { flags: ['--no-sandbox'] }),
    attach: async (): Promise<CdpConnection> => {
      if (failAttachAt === sockets.length + 1) {
        throw new Error('No window.html target');
      }
      const owner = launches.length;
      const reply = injectionReplies(owner, newWindow, () => made.socket);
      const made = fakeCdp((method, params) => {
        const injected = reply(method);
        if (injected !== null) {
          return injected;
        }
        if (method === 'Runtime.enable') {
          events.push(`active line ${owner}`);
          announce(made.socket, owner, newWindow, launches);
        }
        if (method === 'Runtime.evaluate') {
          return { result: { value: String(params['expression']).includes(MARKER_NAME) ? windowMarkers(owner, options.markers === true) : PAGE_STATE } };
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
    ...autoAttachParts(options.autoAttach, browsers),
    targets: async () => [{ type: 'page', url: `vivaldi-window-${launches.length}`, webSocketDebuggerUrl: 'ws://secret' }, ...probedTargets(options.probeWindow)],
    connect: async (url: string): Promise<CdpConnection> => {
      const probe = fakeCdp((method, params) => (method === 'Runtime.evaluate' ? { result: { value: String(params['expression']).includes(MARKER_NAME) ? probeMarkers(options.markers === true) : PROBE_VALUE } } : {}));
      probes.push({ url, socket: probe.socket });
      return probe.cdp;
    },
    ...(activeWaitMs === undefined ? {} : { activeWaitMs }),
    ...(activeRetryMs === undefined ? {} : { activeRetryMs }),
    ...(newWindow === 'dies' ? { crashWait: { limitMs: 50, intervalMs: 10 } } : {}),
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
  };
  return { run: new LiveRun(parts, new Cleanup()), dir, profile, launches, sockets, browsers, events, probes, clock };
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
  const methods = second.methods();
  assert.ok(methods.includes('Page.setBypassCSP'));
  assert.ok(methods.includes('Page.reload'));
  const source = String(second.sent.find((message) => message.method === 'Page.addScriptToEvaluateOnNewDocument')?.params['source']);
  assert.match(source, /127\.0\.0\.1:2\/loader\.js/);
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
  assert.match(readFileSync(join(made.dir, 'report.md'), 'utf8'), /restart 1: quit did not end within [\d.]+ s, used the signal stop/);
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

async function failedDetail(made: Rig): Promise<string> {
  assert.equal(await made.run.run(), 1);
  const report = JSON.parse(readFileSync(join(made.dir, 'report.json'), 'utf8')) as { results: Array<{ detail: string }> };
  return report.results.at(-1)?.detail ?? '';
}

const restartOnce = (): Check[] => [
  {
    run: async (_session, control): Promise<CheckResult[]> => {
      await (control as LabControl).restart();
      return [];
    },
  },
];

test('a failed active stage records the new window console and targets', async () => {
  const made = rig(restartOnce, { newWindow: 'noisy', activeWaitMs: 300 });

  const detail = await failedDetail(made);

  assert.match(detail, /restart failed at active on /);
  assert.match(detail, /error: Failed to load resource: net::ERR_FAILED/);
  assert.match(detail, /exception: TypeError: boom at chrome-extension:\/\/x\/boot\.js:7/);
  assert.match(detail, /new window page: .*chrome-error:\/\/chromewebdata\/.*complete/);
  assert.match(detail, /targets at attach: \[\{"type":"page","url":"vivaldi-window-2"\}\]/);
  assert.match(detail, /targets at failure: \[\{"type":"page","url":"vivaldi-window-2"\}\]/);
  assert.doesNotMatch(detail, /ws:\/\/secret/);
});

test('a dead connection fails the active stage at once with its reason', async () => {
  const made = rig(restartOnce, { newWindow: 'dies', activeWaitMs: 20_000 });
  const started = Date.now();

  const detail = await failedDetail(made);

  assert.ok(Date.now() - started < 5000);
  assert.match(detail, /restart failed at active on .*: the lab browser exited \(code 1, signal none\)/);
});

test('a late active line triggers one second injection and a note', async () => {
  const made = rig(restartOnce, { newWindow: 'late', activeWaitMs: 5000, activeRetryMs: 300 });

  const detail = await failedDetail(made);

  const second = made.sockets[1] as FakeSocket;
  assert.match(detail, /restart failed at active on /);
  assert.equal(second.methods().filter((method) => method === 'Page.addScriptToEvaluateOnNewDocument').length, 1);
  assert.equal(second.methods().filter((method) => method === 'Page.reload').length, 1);
  assert.doesNotMatch(readFileSync(join(made.dir, 'report.md'), 'utf8'), /the payload was injected again/);
});

test('the failure detail reports what the injection did', async () => {
  const made = rig(restartOnce, { newWindow: 'noisy', activeWaitMs: 300 });

  const detail = await failedDetail(made);

  assert.match(detail, /injection 1: script identifier "script-2-1", reload \{"reloaded":2\}/);
  assert.match(detail, /new window page: .*"scripts":3.*"marked":0.*"navigation":"navigate"/);
});

test('a failed active stage records a timeline of the targets and their probes', async () => {
  const made = rig(restartOnce, { newWindow: 'noisy', activeWaitMs: 300, probeWindow: true });

  const detail = await failedDetail(made);

  assert.match(detail, /baseline: .*chromewebdata/);
  assert.match(detail, /timeline \(\d+ samples/);
  assert.match(detail, /t\+0\.0s ABCDEF01\|app\|chrome-extension:\/\/x\/window\.html\|Vivaldi\|.*=>\["chrome-extension:\/\/x\/window\.html","complete",0,3,true,"object","object","object","Vivaldi"\]/);
  assert.match(detail, /12345678\|page\|about:blank#112-restart\|about:blank\|/);
  assert.deepEqual(made.probes.map((probe) => probe.url), ['ws://probe-window']);
  assert.ok(made.probes.every((probe) => probe.socket.closed));
  detail.split('\n').forEach((line) => assert.ok(line.length <= 400));
});

test('a failed active stage records the payload requests and navigation events', async () => {
  const made = rig(restartOnce, { newWindow: 'noisy', activeWaitMs: 300 });

  const detail = await failedDetail(made);

  assert.match(detail, /execution contexts: 2 created, 1 destroyed/);
  assert.match(detail, /t\+0\.0s frameNavigated chrome-extension:\/\/x\/window\.html/);
  assert.match(detail, /t\+0\.0s lifecycle DOMContentLoaded/);
  assert.match(detail, /t\+0\.0s lifecycle load/);
  assert.match(detail, /payload requests: 1 seen, 1 failed/);
  assert.match(detail, /t\+0\.0s loader\.js failed net::ERR_BLOCKED_BY_CSP blocked=csp/);
  assert.doesNotMatch(detail, /ERR_OTHER/);
  const methods = (made.sockets[1] as FakeSocket).methods();
  assert.ok(methods.indexOf('Network.enable') < methods.indexOf('Page.addScriptToEvaluateOnNewDocument'));
});

test('the bootstrap records its start and the result of the import in the page', async () => {
  const logs: string[] = [];
  const listeners = new Map<string, (event: unknown) => void>();
  const page: Record<string, unknown> = {
    performance: { now: () => 12 },
    location: { href: 'chrome-extension://x/window.html' },
    document: { readyState: 'loading' },
    console: { debug: (...words: unknown[]) => logs.push(words.join(' ')), error: () => undefined },
    addEventListener: (type: string, listener: (event: unknown) => void) => listeners.set(type, listener),
  };
  page['window'] = page;

  runInNewContext(PayloadInjector.bootstrap(PAYLOAD_URL), page);
  const early = JSON.parse(JSON.stringify(page[MARKER_NAME])) as Array<{ t: number; e: string; href: string; ready: string }>;
  await new Promise((resolve) => setImmediate(resolve));
  (listeners.get('error') as (event: unknown) => void)({ message: 'x'.repeat(400) });
  (listeners.get('unhandledrejection') as (event: unknown) => void)({ reason: new Error('late') });
  const marks = (JSON.parse(JSON.stringify(page[MARKER_NAME])) as Array<{ e: string }>).map(({ e }) => e);
  const raise = listeners.get('error') as (event: unknown) => void;
  Array.from({ length: 40 }, () => raise({ message: 'again' }));

  assert.deepEqual(early, [{ t: 12, e: 'bootstrap started', href: 'chrome-extension://x/window.html', ready: 'loading' }]);
  assert.match(String(marks[1]), /^import rejected: /);
  assert.match(String(marks[2]), /^error: x{20}/);
  assert.ok(String(marks[2]).length <= 300);
  assert.match(String(marks[3]), /^unhandledrejection: .*late/);
  assert.match(PayloadInjector.bootstrap(PAYLOAD_URL), /import resolved/);
  assert.ok(logs.length >= 4);
  assert.deepEqual(logs.filter((line) => !line.startsWith('[VivArcDi:lab]')), []);
  assert.equal((page[MARKER_NAME] as unknown[]).length, 30);
});

test('a failed active stage reports the markers of the new window and of the baseline', async () => {
  const made = rig(restartOnce, { newWindow: 'noisy', activeWaitMs: 300, probeWindow: true, markers: true });

  const detail = await failedDetail(made);

  assert.match(detail, /baseline markers: \[\{"e":"baseline marker"\}\]/);
  assert.match(detail, /\nmarkers:\n/);
  assert.match(detail, /t\+0\.0s \[\{"e":"sampled marker"\}\]/);
  assert.match(detail, /markers at failure: \[\{"e":"new window marker"\}\]/);
  assert.equal(detail.split('\n').filter((line) => line.includes('sampled marker')).length, 1);
});

interface Sent {
  method: string;
  params: Record<string, unknown>;
  sessionId?: string;
}

test('a restart registers the payload before window.html loads when auto-attach sees the window', async () => {
  const made = rig(restarting(1), { autoAttach: 'sees' });

  assert.equal(await made.run.run(), 0);

  const [browser] = made.browsers as [FakeSocket];
  const sent = browser.sent as unknown as Sent[];
  const ofWindow = sent.filter((message) => message.sessionId === 'window-session').map((message) => message.method);
  assert.deepEqual(ofWindow, ['Page.enable', 'Page.setBypassCSP', 'Page.addScriptToEvaluateOnNewDocument', 'Runtime.runIfWaitingForDebugger']);
  assert.deepEqual(sent.filter((message) => message.sessionId === 'tab-session').map((message) => message.method), ['Runtime.runIfWaitingForDebugger']);
  const source = String(sent.find((message) => message.method === 'Page.addScriptToEvaluateOnNewDocument')?.params['source']);
  assert.match(source, /127\.0\.0\.1:2\/loader\.js/);
  assert.equal(made.browsers.length, 1);
  const methods = (made.sockets[1] as FakeSocket).methods();
  assert.ok(!methods.includes('Page.reload'));
  assert.ok(!methods.includes('Page.addScriptToEvaluateOnNewDocument'));
  assert.match(readFileSync(join(made.dir, 'report.md'), 'utf8'), /restart 1: the payload was registered before window\.html loaded, without a reload/);
});

test('a restart falls back to the reload when the window existed before auto-attach', async () => {
  const made = rig(restarting(1), { autoAttach: 'misses' });

  assert.equal(await made.run.run(), 0);

  const methods = (made.sockets[1] as FakeSocket).methods();
  assert.ok(methods.includes('Page.reload'));
  assert.ok(methods.includes('Page.addScriptToEvaluateOnNewDocument'));
  assert.match(readFileSync(join(made.dir, 'report.md'), 'utf8'), /restart 1: the window existed before auto-attach, the payload was injected with a reload/);
});

test('the failure detail of a restart says which auto-attach path was taken', async () => {
  const seen = await failedDetail(rig(restartOnce, { autoAttach: 'sees', newWindow: 'noisy', activeWaitMs: 300 }));
  const missed = await failedDetail(rig(restartOnce, { autoAttach: 'misses', newWindow: 'noisy', activeWaitMs: 300 }));

  assert.match(seen, /injection 1: auto-attach path: registered before window\.html loaded, without a reload; window\.html target seen waiting for the debugger: yes/);
  assert.match(missed, /injection 1: auto-attach path: the window existed before auto-attach, injected with a reload; window\.html target seen waiting for the debugger: no/);
  assert.match(missed, /injection 2: script identifier/);
});
