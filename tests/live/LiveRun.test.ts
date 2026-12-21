import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Cleanup } from '../../scripts/live/Cleanup.js';
import { ExtensionPinner } from '../../scripts/live/ExtensionPinner.js';
import { LiveRun } from '../../scripts/live/LiveRun.js';
import type { LabBuild } from '../../scripts/live/LabVivaldi.js';
import type { LiveRunParts } from '../../scripts/live/LiveRun.js';
import { Report } from '../../scripts/live/Report.js';
import type { CheckResult } from '../../scripts/live/Report.js';
import { VivaldiProcess } from '../../scripts/live/VivaldiProcess.js';
import type { ExitListener } from '../../scripts/live/VivaldiProcess.js';
import type { Check } from '../../scripts/live/Session.js';
import { answerLabWindow, consoleEvent, evaluations, FakeChild, fakeCdp, fakePage, tempDir } from './fakes.js';
import type { FakeSocket, Responder } from './fakes.js';

const PNG = Buffer.from('fake png');
const ACTIVE = '0.59.0 active on Vivaldi 8.3 (selectors 8.1, modules: peek)';
const WINDOW_WORDS = 'inner 1260x1004, outer 1260x1004, #browser x=0 y=0 1260x1004';
const DOM = '<html><body><div id="browser"></div></body></html>';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

interface Harness {
  run: LiveRun;
  dir: string;
  events: string[];
  socket: FakeSocket;
  exit: ExitListener;
}

function harness(
  checks: Check[],
  overrides: Partial<LiveRunParts> = {},
  respond?: (method: string, params: Record<string, unknown>) => ReturnType<Responder> | undefined,
  missingPolls = 0,
): Harness {
  const dir = tempDir();
  const events: string[] = [];
  const exitListeners: ExitListener[] = [];
  const polls = { count: 0 };
  const { cdp, socket } = fakeCdp((method, params) => {
    const window = method === 'Runtime.evaluate' ? answerLabWindow(params, polls, missingPolls) : undefined;
    if (window !== undefined) {
      return window;
    }
    const custom = respond?.(method, params);
    if (custom !== undefined) {
      return custom;
    }
    if (method === 'Runtime.enable') {
      queueMicrotask(() => socket.emit('Runtime.consoleAPICalled', consoleEvent('info', '[VivArcDi]', ACTIVE)));
    }
    if (method === 'Runtime.evaluate') {
      return { result: { value: DOM } };
    }
    return method === 'Page.captureScreenshot' ? { data: PNG.toString('base64') } : {};
  });
  const parts: LiveRunParts = {
    prepareLab: async () => ({ executable: '/lab/Vivaldi', vivaldiVersion: '8.3.4191.44', resourcesDir: '/lab/r', labDir: '/lab' }),
    deployPayload: async () => undefined,
    createProfile: async () => ({ path: '/tmp/profile', remove: async () => void events.push('profile removed') }),
    launch: async () => ({
      endpoint: 'http://127.0.0.1:1',
      onExit: (listener) => void exitListeners.push(listener),
      quit: async () => true,
      stop: async () => (events.push('vivaldi stopped'), 1),
    }),
    attach: async () => cdp,
    labWindow: () => ({ pin: async () => true, inner: async () => ({ width: 1260, height: 1004 }), describe: async () => WINDOW_WORDS }),
    pinExtensions: async () => undefined,
    catalog: async () => ({ version: '8.1', selectors: { browser: '#browser' } }),
    checks: () => checks,
    report: new Report(dir),
    browserLog: join(dir, 'vivaldi.log'),
    payloadVersion: '0.59.0',
    crashWait: fakeWait(),
    ...overrides,
  };
  return { run: new LiveRun(parts, new Cleanup()), dir, events, socket, exit: (code, signal) => exitListeners.forEach((l) => l(code, signal)) };
}

function fakeWait(sleeps: number[] = [], limitMs?: number): NonNullable<LiveRunParts['crashWait']> {
  let clock = Date.now();
  return {
    now: () => clock,
    sleep: async (ms): Promise<void> => {
      sleeps.push(ms);
      clock += ms;
    },
    ...(limitMs === undefined ? {} : { limitMs }),
  };
}

const check = (results: CheckResult[]): Check => ({ run: async () => results });

test('the checks wait for the active line of the payload', async () => {
  const order: string[] = [];
  const checking: Check = {
    run: async () => {
      order.push('check');
      return [];
    },
  };
  const holder: { made?: Harness } = {};
  const made = harness([checking], {}, (method) => {
    if (method !== 'Runtime.enable') {
      return undefined;
    }
    setTimeout(() => {
      order.push('active');
      (holder.made as Harness).socket.emit('Runtime.consoleAPICalled', consoleEvent('info', '[VivArcDi]', ACTIVE));
    }, 0);
    return {};
  });
  holder.made = made;

  await made.run.run();

  assert.deepEqual(order, ['active', 'check']);
});

test('harness cleans up after a failed run', async () => {
  const failing: Check = {
    run: async () => {
      throw new Error('the window vanished');
    },
  };
  const { run, events, socket, dir } = harness([failing]);

  const code = await run.run();

  assert.equal(code, 1);
  assert.deepEqual(events, ['vivaldi stopped', 'profile removed']);
  assert.equal(socket.closed, true);
  assert.match(readFileSync(join(dir, 'report.md'), 'utf8'), /the window vanished/);
});

test('cleans up when Vivaldi cannot be attached', async () => {
  const { run, events } = harness([], {
    attach: async () => {
      throw new Error('No window.html target');
    },
  });

  assert.equal(await run.run(), 1);
  assert.deepEqual(events, ['vivaldi stopped', 'profile removed']);
});

test('harness saves a screenshot and fails on a failed check', async () => {
  const { run, dir, socket } = harness([
    check([{ name: 'selector tabStrip', outcome: 'fail', detail: '.tab-strip in default' }]),
  ]);

  const code = await run.run();

  const shot = join(dir, 'screenshots', 'selector-tabstrip.png');
  assert.equal(code, 1);
  assert.ok(socket.methods().includes('Page.captureScreenshot'));
  assert.deepEqual(readFileSync(shot), PNG);
  const report = JSON.parse(readFileSync(join(dir, 'report.json'), 'utf8')) as { results: CheckResult[] };
  assert.equal(report.results[0]?.screenshot, shot);
});

test('harness saves the screenshot taken when a wait times out, before the check cleans up', async () => {
  let shot = 'at the timeout';
  const timedOut: Check = {
    run: async ({ driver }) => {
      try {
        await driver.waitFor('false', 60);
      } catch (error) {
        await driver.evaluate('cleanup');
        shot = 'after the cleanup';
        return [{ name: 'popup opens', outcome: 'fail', detail: error instanceof Error ? error.message : '' }];
      }
      return [{ name: 'popup opens', outcome: 'pass', detail: '' }];
    },
  };
  const { run, dir, socket } = harness([timedOut], {}, (method, params) => {
    if (method === 'Runtime.evaluate') {
      const expression = String(params['expression']);
      return { result: { value: expression.startsWith('(async () => Boolean(await') ? false : DOM } };
    }
    if (method === 'Page.captureScreenshot') {
      return { data: Buffer.from(shot).toString('base64') };
    }
    return undefined;
  });

  assert.equal(await run.run(), 1);
  assert.equal(readFileSync(join(dir, 'screenshots', 'popup-opens.png'), 'utf8'), 'at the timeout');
  assert.equal(socket.methods().filter((name) => name === 'Page.captureScreenshot').length, 1);
});

test('passes with no screenshot when every check passes or is not checked', async () => {
  const { run, dir } = harness([
    check([
      { name: 'selector browser', outcome: 'pass', detail: '' },
      { name: 'selector rare', outcome: 'not checked', detail: 'needs a split view' },
    ]),
  ]);

  assert.equal(await run.run(), 0);
  assert.equal(existsSync(join(dir, 'screenshots')), false);
});

test('report lists versions, results and console lines', async () => {
  const { run, dir } = harness([check([{ name: 'selector browser', outcome: 'pass', detail: '#browser in default' }])]);

  await run.run();

  const report = JSON.parse(readFileSync(join(dir, 'report.json'), 'utf8')) as Record<string, unknown>;
  assert.equal(report['vivaldiVersion'], '8.3.4191.44');
  assert.equal(report['payloadVersion'], '0.59.0');
  assert.equal(report['catalogVersion'], '8.1');
  const [recorded] = report['results'] as CheckResult[];
  assert.deepEqual({ ...recorded, durationMs: 0 }, { name: 'selector browser', outcome: 'pass', detail: '#browser in default', durationMs: 0 });
  assert.deepEqual(report['console'], [{ level: 'info', text: `[VivArcDi] ${ACTIVE}` }]);
  const summary = readFileSync(join(dir, 'report.md'), 'utf8');
  assert.match(summary, /Vivaldi 8\.3\.4191\.44, VivArcDi 0\.59\.0, selectors 8\.1/);
  assert.match(summary, /\| selector browser \| pass \|/);
});

test('a recorded scenario carries a non-negative duration in report.json and report.md', async () => {
  const { run, dir } = harness([check([{ name: 'a scenario', outcome: 'pass', detail: 'spec 046' }])]);

  await run.run();

  const report = JSON.parse(readFileSync(join(dir, 'report.json'), 'utf8')) as { results: CheckResult[] };
  const duration = report.results[0]?.durationMs;
  assert.equal(typeof duration, 'number');
  assert.ok((duration ?? -1) >= 0);
  assert.match(readFileSync(join(dir, 'report.md'), 'utf8'), /\| a scenario \| pass \| spec 046 \| \d+\.\d s \|/);
});

test('the first launch starts the payload without a reload', async () => {
  const { run, socket } = harness([check([{ name: 'selector browser', outcome: 'pass', detail: '' }])]);

  assert.equal(await run.run(), 0);

  const methods = socket.methods();
  for (const method of ['Page.reload', 'Page.addScriptToEvaluateOnNewDocument', 'Page.setBypassCSP']) {
    assert.ok(!methods.includes(method), method);
  }
  const imports = evaluations(socket).filter((expression) => expression.includes('import('));
  assert.equal(imports.length, 1);
  assert.match(imports[0] ?? '', /import\(new URL\("vivarcdi\/loader\.js", location\.href\)\.href\)/);
  assert.doesNotMatch(imports[0] ?? '', /127\.0\.0\.1/);
});

test('the first launch waits for the interface before it starts the payload', async () => {
  const { run, socket } = harness([check([{ name: 'selector browser', outcome: 'pass', detail: '' }])], {}, undefined, 2);

  assert.equal(await run.run(), 0);

  const kinds = evaluations(socket).map((expression) => (expression.includes('import(') ? 'import' : expression.startsWith('document.querySelector(') ? 'poll' : 'other'));
  assert.deepEqual(kinds.filter((kind) => kind !== 'other').slice(0, 4), ['poll', 'poll', 'poll', 'import']);
  assert.match(evaluations(socket).find((expression) => expression.startsWith('document.querySelector(')) ?? '', /#browser/);
});

test('the first launch fails at the stage interface when the window shows no interface', async () => {
  const { run, socket, dir } = harness([check([{ name: 'selector browser', outcome: 'pass', detail: '' }])], { interfaceWaitMs: 300 }, undefined, Infinity);

  assert.equal(await run.run(), 1);

  assert.match(readFileSync(join(dir, 'report.md'), 'utf8'), /first launch failed at interface: the window showed no #browser within 0\.3 s/);
  assert.ok(!evaluations(socket).some((expression) => expression.includes('import(')));
  assert.doesNotMatch(readFileSync(join(dir, 'report.md'), 'utf8'), /\| selector browser \|/);
});

test('harness saves a dom dump on a failed check', async () => {
  const failing = harness([check([{ name: 'selector tabStrip', outcome: 'fail', detail: '' }])]);
  const passing = harness([check([{ name: 'selector browser', outcome: 'pass', detail: '' }])]);

  await failing.run.run();
  await passing.run.run();

  assert.equal(readFileSync(join(failing.dir, 'window.html'), 'utf8'), DOM);
  assert.equal(existsSync(join(passing.dir, 'window.html')), false);
});

function liveSources(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      return liveSources(path);
    }
    return ['.ts', '.py'].some((extension) => entry.name.endsWith(extension)) ? [path] : [];
  });
}

test('deploys nothing when the copy fails its signature', async () => {
  const signature = 'the code signature of the lab copy is invalid';
  let deployed = false;
  const { run, dir } = harness([], {
    prepareLab: async () => {
      throw new Error(signature);
    },
    deployPayload: async () => {
      deployed = true;
    },
  });

  assert.equal(await run.run(), 1);
  assert.equal(deployed, false);
  assert.ok(readFileSync(join(dir, 'report.md'), 'utf8').includes(signature));
});

test('deploys only after removing the previous payload and verifying the copy', async () => {
  const events: string[] = [];
  const build: LabBuild = { executable: '/lab/Vivaldi', vivaldiVersion: '8.3.4191.44', resourcesDir: '/lab/r', labDir: '/lab' };
  let deployed: LabBuild | null = null;
  const { run } = harness([], {
    prepareLab: async () => {
      events.push('prepare');
      return build;
    },
    deployPayload: async (received) => {
      events.push('deploy');
      deployed = received;
    },
  });

  await run.run();

  assert.deepEqual(events, ['prepare', 'deploy']);
  assert.equal(deployed, build);
});

test('serves the page without intercepting or reading the origin', async () => {
  const { run, socket } = harness([check([{ name: 'selector browser', outcome: 'pass', detail: '' }])]);

  await run.run();

  assert.deepEqual(socket.methods().filter((method) => method.startsWith('Fetch.')), []);
  const sources = liveSources(join(ROOT, 'scripts', 'live'));
  assert.ok(sources.length > 0);
  for (const path of sources) {
    assert.ok(!readFileSync(path, 'utf8').includes('chrome-extension://'), path);
  }
});

test('a run serves no payload over http', async () => {
  const { run } = harness([check([{ name: 'selector browser', outcome: 'pass', detail: '' }])]);

  assert.equal(await run.run(), 0);

  const sources = liveSources(join(ROOT, 'scripts', 'live'));
  assert.ok(sources.length > 0);
  for (const path of sources) {
    const text = readFileSync(path, 'utf8');
    for (const word of ['node:http', 'createServer', 'servePayload', 'PayloadServer']) {
      assert.ok(!text.includes(word), `${path} holds ${word}`);
    }
  }
});

test('harness keeps the browser output in the run folder', async () => {
  const dir = tempDir();
  const log = join(dir, 'vivaldi.log');
  const { run } = harness([], {
    report: new Report(dir),
    browserLog: log,
    prepareLab: async () => {
      throw new Error('the copy is broken');
    },
  });

  assert.equal(await run.run(), 1);

  const report = JSON.parse(readFileSync(join(dir, 'report.json'), 'utf8')) as { browserLog: string };
  assert.equal(report.browserLog, log);
  assert.match(readFileSync(join(dir, 'report.md'), 'utf8'), /vivaldi\.log/);
});

test('harness stops at once when the lab browser exits', async () => {
  const holder: { made?: Harness } = {};
  const waiting: Check = {
    run: async (session) => {
      const made = holder.made as Harness;
      made.socket.send = (): void => undefined;
      setTimeout(() => made.exit(null, 'SIGSEGV'), 5);
      await session.driver.evaluate('1');
      return [];
    },
  };
  const made = harness([waiting]);
  holder.made = made;
  const started = Date.now();

  const code = await made.run.run();

  assert.equal(code, 1);
  assert.ok(Date.now() - started < 5000);
  const summary = readFileSync(join(made.dir, 'report.md'), 'utf8');
  assert.match(summary, /the lab browser exited \(code null, signal SIGSEGV\)/);
  assert.ok(!summary.includes('got no answer'));
  assert.deepEqual(made.events, ['vivaldi stopped', 'profile removed']);
});

test('does not wait when the harness stopped the browser', async () => {
  const sleeps: number[] = [];
  const made = harness([check([])], { crashWait: fakeWait(sleeps) });

  await made.run.run();

  assert.deepEqual(sleeps, []);
});

test('waits for a crash report when the browser exited on its own', async () => {
  const sleeps: number[] = [];
  const holder: { made?: Harness } = {};
  const exiting: Check = {
    run: async () => {
      (holder.made as Harness).exit(null, 'SIGSEGV');
      return [];
    },
  };
  const made = harness([exiting], { crashWait: fakeWait(sleeps, 1500) });
  holder.made = made;

  await made.run.run();

  assert.ok(sleeps.length > 0);
});

test('waits for a crash report when the connection closed before the browser exit arrived', async () => {
  const sleeps: number[] = [];
  const holder: { made?: Harness } = {};
  const closing: Check = {
    run: async () => {
      (holder.made as Harness).socket.emitClose();
      return [];
    },
  };
  const made = harness([closing], { crashWait: fakeWait(sleeps, 1500) });
  holder.made = made;

  await made.run.run();

  assert.ok(sleeps.length > 0);
});

test('runs the checks when extensions cannot be pinned', async () => {
  const sleeps: number[] = [];
  const logs: string[] = [];
  const order: string[] = [];
  const page = fakePage({ extensionActionUtils: { getToolbarExtensions: (): void => undefined } });
  let clock = 0;
  const wait = {
    now: (): number => clock,
    sleep: async (ms: number): Promise<void> => {
      sleeps.push(ms);
      clock += ms;
    },
  };
  const pinner = new ExtensionPinner(['VivArcDi fixture extension'], wait, (message) => void logs.push(message));
  const checking: Check = {
    run: async () => {
      order.push('check');
      return [];
    },
  };
  const { run } = harness([checking], {
    pinExtensions: async () => {
      await pinner.pin(page);
      order.push('pin');
    },
  });

  assert.equal(await run.run(), 0);
  assert.deepEqual(order, ['pin', 'check']);
  assert.deepEqual(logs, ['Vivaldi has no setOnToolbar: the extensions are not pinned']);
  assert.deepEqual(sleeps, []);
});

test('harness does not wait to stop a Vivaldi that already ended', async () => {
  const endings: Array<Partial<FakeChild>> = [{ exitCode: 1 }, { signalCode: 'SIGKILL' }];
  for (const ending of endings) {
    const child = new FakeChild();
    const profile = tempDir();
    const { run, dir, events } = harness([], {
      launch: async (executable) => {
        const vivaldi = await VivaldiProcess.start(executable, profile, () => {
          writeFileSync(join(profile, 'DevToolsActivePort'), '53211\n');
          return child;
        });
        Object.assign(child, ending);
        return vivaldi;
      },
    });

    assert.equal(await run.run(), 0);
    assert.ok(existsSync(join(dir, 'report.md')));
    assert.deepEqual(events, ['profile removed']);
    assert.deepEqual(child.signals, []);
  }
});

test('report notes the window geometry at the start of the run and at a failure with no element', async () => {
  const report = new Report(tempDir());
  const failing = check([{ name: 'popup opens', outcome: 'fail', detail: 'The centre of .tab at 1, 2 is not over an element' }]);
  const covered = check([{ name: 'other', outcome: 'fail', detail: 'The centre of .tab at 1, 2 is covered by div' }]);
  const { run } = harness([failing, covered], { report });

  await run.run();

  assert.deepEqual(report.notes, [
    `Window at the start of the run: ${WINDOW_WORDS}`,
    `Window when popup opens found no element: ${WINDOW_WORDS}`,
  ]);
});

test('harness pins the window before the checks and stops when it cannot', async () => {
  const { run, dir } = harness([check([{ name: 'selector browser', outcome: 'pass', detail: '' }])], {
    labWindow: () => ({
      pin: async (): Promise<boolean> => {
        throw new Error('The window did not shrink to 1260x1004');
      },
      inner: async (): Promise<{ width: number; height: number }> => ({ width: 1260, height: 1004 }),
      describe: async (): Promise<string> => WINDOW_WORDS,
    }),
  });

  assert.equal(await run.run(), 1);
  assert.match(readFileSync(join(dir, 'report.md'), 'utf8'), /did not shrink to 1260x1004/);
  assert.doesNotMatch(readFileSync(join(dir, 'report.md'), 'utf8'), /selector browser/);
});

test('harness fails when the lab window is smaller than the pinned size', async () => {
  const { run, dir } = harness([check([{ name: 'selector browser', outcome: 'pass', detail: '' }])], {
    labWindow: () => ({
      pin: async (): Promise<boolean> => false,
      inner: async (): Promise<{ width: number; height: number }> => ({ width: 1028, height: 780 }),
      describe: async (): Promise<string> => 'inner 1028x780, outer 1044x788, #browser missing',
    }),
  });

  assert.equal(await run.run(), 1);
  const report = readFileSync(join(dir, 'report.md'), 'utf8');
  assert.match(report, /the lab window is too small: expected at least 1260x1004, got 1028x780/);
  assert.doesNotMatch(report, /selector browser/);
});

test('a run without a restart launches one Vivaldi as before', async () => {
  const launched: string[] = [];
  const asked: unknown[] = [];
  const { run, events, dir } = harness([{ run: async (_session, lab): Promise<CheckResult[]> => (asked.push(lab), []) }], {
    launch: async () => {
      launched.push('launch');
      return { endpoint: 'http://127.0.0.1:1', onExit: (): void => undefined, quit: (): Promise<boolean> => Promise.resolve(true), stop: async (): Promise<number> => (events.push('vivaldi stopped'), 1) };
    },
  });

  assert.equal(await run.run(), 0);

  assert.equal(launched.length, 1);
  assert.equal(typeof (asked[0] as { restart?: unknown }).restart, 'function');
  assert.deepEqual(events, ['vivaldi stopped', 'profile removed']);
  assert.ok(!/restart/.test(readFileSync(join(dir, 'report.md'), 'utf8')));
  assert.equal(existsSync(join(dir, 'crashes')), false);
});

test('a run fails when the lab copy staged an update', async () => {
  const { run, dir } = harness([check([{ name: 'ok', outcome: 'pass', detail: '' }])], { stagedUpdate: async () => ['8.3.4191.64', 'new_vivaldi.exe'] });

  const code = await run.run();

  const report = JSON.parse(readFileSync(join(dir, 'report.json'), 'utf8')) as { results: CheckResult[] };
  const staged = report.results.find((result) => result.name === 'the lab copy staged no update');
  assert.equal(staged?.outcome, 'fail');
  assert.match(staged?.detail ?? '', /8\.3\.4191\.64, new_vivaldi\.exe/);
  assert.equal(code, 1);
});

test('a run adds no result when the lab copy staged nothing', async () => {
  const { run, dir } = harness([check([{ name: 'ok', outcome: 'pass', detail: '' }])], { stagedUpdate: async () => [] });

  const code = await run.run();

  const report = JSON.parse(readFileSync(join(dir, 'report.json'), 'utf8')) as { results: CheckResult[] };
  assert.deepEqual(report.results.map((result) => result.name), ['ok']);
  assert.equal(code, 0);
});

test('the notes of the lab build go to the report', async () => {
  const build: LabBuild = { executable: '/lab/Vivaldi', vivaldiVersion: '8.3.4191.44', resourcesDir: '/lab/r', labDir: '/lab', notes: ['removed new_vivaldi.exe'] };
  const { run, dir } = harness([check([])], { prepareLab: async () => build });

  await run.run();

  const report = JSON.parse(readFileSync(join(dir, 'report.json'), 'utf8')) as { notes: string[] };
  assert.ok(report.notes.includes('removed new_vivaldi.exe'));
});
