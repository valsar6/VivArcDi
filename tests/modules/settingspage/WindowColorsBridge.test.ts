import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { Logger } from '../../../src/core/support/Logger.js';
import { BridgeListener } from '../../../src/modules/settingspage/BridgeListener.js';
import type { WindowRuntime } from '../../../src/modules/settingspage/BridgeListener.js';
import { WindowColorsBridge } from '../../../src/modules/settingspage/WindowColorsBridge.js';
import { BRIDGE_PORT_NAME } from '../../../src/modules/settingspage/bridge/BridgeProtocol.js';
import type { BridgeReply } from '../../../src/modules/settingspage/bridge/BridgeProtocol.js';
import { asWindowColors } from '../../../src/modules/settingspage/bridge/WindowColorsProtocol.js';
import { SilentSink } from '../../loader/fakes.js';
import { DomDocument, asDocument } from '../../core/dom.js';

type MessageListener = (message: unknown, sender: unknown, reply: (reply: BridgeReply) => void) => boolean;

const OWN = 7;
const OTHER = 8;
const LIGHT = { '--vivarcdi-space': '#d0c9c5', '--vivarcdi-ink': '#212121', '--vivarcdi-gradient': 'linear-gradient(135deg, #f3b8ac, #8ae3f2)', '--colorHighlightBg': '#4c7fd9' };
const LIGHT_COLORS = { space: '#d0c9c5', ink: '#212121', gradient: 'linear-gradient(135deg, #f3b8ac, #8ae3f2)', highlight: '#4c7fd9' };
const DARK = { '--vivarcdi-space': '#501d3c', '--vivarcdi-ink': '#f2f2f2', '--vivarcdi-gradient': '', '--colorHighlightBg': '#b46ad0' };
const DARK_COLORS = { space: '#501d3c', ink: '#f2f2f2', gradient: '', highlight: '#b46ad0' };

class FakePort {
  public sent: unknown[] = [];
  public name = BRIDGE_PORT_NAME;
  public sender: unknown;
  public onMessage = { addListener: (): void => undefined };
  #disconnects: Array<() => void> = [];
  public onDisconnect = { addListener: (listener: () => void): void => void this.#disconnects.push(listener) };

  constructor(windowId: number) {
    this.sender = { tab: { windowId } };
  }

  public postMessage = (message: unknown): void => void this.sent.push(message);

  public close(): void {
    this.#disconnects.forEach((disconnect) => disconnect());
  }
}

class FakeRuntime implements WindowRuntime {
  public messages: MessageListener[] = [];
  public connects: Array<(port: FakePort) => void> = [];
  public onMessage = {
    addListener: (listener: MessageListener): void => void this.messages.push(listener),
    removeListener: (): void => void (this.messages = []),
  };
  public onConnect = {
    addListener: (listener: (port: FakePort) => void): void => void this.connects.push(listener),
    removeListener: (): void => void (this.connects = []),
  };

  public ask(call: string, windowId: number | null): Promise<BridgeReply | 'ignored'> {
    return new Promise((resolve) => {
      const sender = windowId === null ? {} : { tab: { windowId } };
      if (!this.messages.some((listener) => listener({ vivarcdi: 'window-colors', call }, sender, resolve))) {
        resolve('ignored');
      }
    });
  }

  public open(windowId: number): FakePort {
    const port = new FakePort(windowId);
    this.connects.forEach((connect) => connect(port));
    return port;
  }
}

class FakeObserver {
  public static open: FakeObserver[] = [];
  public options: MutationObserverInit = {};
  readonly #changed: () => void;

  constructor(changed: () => void) {
    this.#changed = changed;
  }

  public observe(_target: unknown, options: MutationObserverInit): void {
    this.options = options;
    FakeObserver.open.push(this);
  }

  public disconnect(): void {
    FakeObserver.open = FakeObserver.open.filter((known) => known !== this);
  }

  public static change(): void {
    FakeObserver.open.forEach((observer) => observer.#changed());
  }
}

let savedObserver: unknown;

beforeEach(() => {
  savedObserver = Reflect.get(globalThis, 'MutationObserver');
  FakeObserver.open = [];
  Object.assign(globalThis, { MutationObserver: FakeObserver });
});

afterEach(() => {
  Object.assign(globalThis, { MutationObserver: savedObserver });
});

interface Setup {
  runtime: FakeRuntime;
  bridge: WindowColorsBridge;
  sink: SilentSink;
  reads: () => number;
  wear: (values: Record<string, string>) => void;
  frame: () => void;
}

async function setUp({ currentWindowId = (): Promise<number> => Promise.resolve(OWN), started = true }: { currentWindowId?: () => Promise<number>; started?: boolean } = {}): Promise<Setup> {
  const document = new DomDocument();
  const sink = new SilentSink();
  const runtime = new FakeRuntime();
  const frames: Array<() => void> = [];
  let values: Record<string, string> = LIGHT;
  let reads = 0;
  document.defaultView = { getComputedStyle: (): { getPropertyValue: (name: string) => string } => ((reads += 1), { getPropertyValue: (name: string): string => values[name] ?? '' }) };
  const listener = new BridgeListener();
  const bridge = new WindowColorsBridge(listener, {
    document: asDocument(document),
    browser: '#browser',
    runtime: { currentWindowId },
    logger: new Logger('test', sink),
    timing: { schedule: (run): number => frames.push(run), cancel: (): void => void frames.splice(0) },
  });
  listener.attach(runtime);
  if (started) {
    await bridge.start();
  }
  return {
    runtime,
    bridge,
    sink,
    reads: (): number => reads,
    wear: (next): void => {
      values = next;
      FakeObserver.change();
    },
    frame: (): void => frames.splice(0).forEach((run) => run()),
  };
}

const pushed = (colors: unknown): unknown => ({ vivarcdi: 'window-colors-changed', colors });

test('watches the colors only while the settings page is open', async () => {
  const { runtime, reads, frame, wear } = await setUp();
  frame();
  assert.equal(FakeObserver.open.length, 0);
  assert.equal(reads(), 0);

  const first = runtime.open(OWN);
  const second = runtime.open(OWN);
  assert.equal(FakeObserver.open.length, 1);
  assert.equal(FakeObserver.open[0]?.options.attributeFilter?.includes('style'), true);
  first.close();
  assert.equal(FakeObserver.open.length, 1);
  second.close();
  assert.equal(FakeObserver.open.length, 0);

  const before = reads();
  wear(DARK);
  frame();
  assert.equal(reads(), before);
});

test('the color channel only reads', async () => {
  const { runtime } = await setUp();
  assert.deepEqual(await runtime.ask('read', OWN), { ok: true, value: LIGHT_COLORS });
  for (const call of ['set', 'write', 'choose', 'watch']) {
    const reply = await runtime.ask(call, OWN);
    assert.equal(reply !== 'ignored' && !reply.ok && reply.error, 'unknown-call');
  }
});

test('leaves the pages of another window to that window', async () => {
  const { runtime, frame, wear } = await setUp();
  assert.equal(await runtime.ask('read', OTHER), 'ignored');
  assert.equal(await runtime.ask('read', null), 'ignored');
  const stranger = runtime.open(OTHER);
  assert.equal(FakeObserver.open.length, 0);
  const own = runtime.open(OWN);
  wear(DARK);
  frame();
  assert.deepEqual(own.sent, [pushed(DARK_COLORS)]);
  assert.deepEqual(stranger.sent, []);
});

test('pushes the colors once for each change', async () => {
  const { runtime, frame, wear } = await setUp();
  const page = runtime.open(OWN);
  frame();
  wear(LIGHT);
  frame();
  wear(DARK);
  wear(DARK);
  frame();
  assert.deepEqual(page.sent, [pushed(LIGHT_COLORS), pushed(DARK_COLORS)]);
});

test('sends the colors to a page that opened before the channel', async () => {
  const { runtime, bridge, frame } = await setUp({ started: false });
  const page = runtime.open(OWN);
  assert.equal(await runtime.ask('read', OWN), 'ignored');
  await bridge.start();
  frame();
  assert.deepEqual(page.sent, [pushed(LIGHT_COLORS)]);
});

test('reads the colors of the vivaldi theme when the look is off', async () => {
  const { runtime, wear } = await setUp();
  wear({ '--colorBg': ' #f5f5f5', '--colorFg': '#383838', '--colorHighlightBg': '#5d7aee' });
  assert.deepEqual(await runtime.ask('read', OWN), { ok: true, value: { space: '#f5f5f5', ink: '#383838', gradient: '', highlight: '#5d7aee' } });
});

test('stops watching with the module and stays silent without a window id', async () => {
  const { runtime, bridge, frame } = await setUp();
  const page = runtime.open(OWN);
  bridge.stop();
  frame();
  assert.equal(FakeObserver.open.length, 0);
  assert.deepEqual(page.sent, []);

  const lost = await setUp({ currentWindowId: () => Promise.reject(new Error('no id')) });
  assert.equal(await lost.runtime.ask('read', OWN), 'ignored');
  assert.deepEqual(lost.sink.lines.map(([level]) => level), ['warn']);
});

test('refuses a message that does not carry the four colors', () => {
  assert.deepEqual(asWindowColors(LIGHT_COLORS), LIGHT_COLORS);
  assert.equal(asWindowColors({ ...LIGHT_COLORS, ink: 3 }), null);
  assert.equal(asWindowColors(null), null);
});
