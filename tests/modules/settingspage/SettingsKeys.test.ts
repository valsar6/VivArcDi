import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { BrowserRuntime } from '../../../src/core/browser/BrowserRuntime.js';
import type { ChromeApi } from '../../../src/core/browser/BrowserTabs.js';
import type { ForwardedKeysContext } from '../../../src/core/browser/ForwardedKeys.js';
import { SelectorCatalog } from '../../../src/core/dom/SelectorCatalog.js';
import { Logger } from '../../../src/core/support/Logger.js';
import { SETTINGS_KEY_CONSOLE_PREFIX, SETTINGS_KEY_MESSAGE_TYPE } from '../../../src/modules/settingspage/SettingsKeyMessage.js';
import { DUPLICATE_MS, SCRIPT_MISSING_WARNING, SettingsKeys } from '../../../src/modules/settingspage/SettingsKeys.js';
import { ShortcutPattern } from '../../../src/modules/settingspage/ShortcutPattern.js';
import { FakeLoader, SilentSink } from '../../loader/fakes.js';
import { DomDocument } from '../../core/dom.js';
import { FakeElement } from '../peek/fakes.js';

const settle = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

let savedObserver: unknown;

beforeEach(() => {
  savedObserver = Reflect.get(globalThis, 'MutationObserver');
  Object.assign(globalThis, {
    MutationObserver: class {
      public observe(): void {}
      public disconnect(): void {}
    },
  });
});

afterEach(() => Object.assign(globalThis, { MutationObserver: savedObserver }));

type Listener = (message: unknown) => void;

interface Setup {
  keys: SettingsKeys;
  webview: FakeElement;
  sink: SilentSink;
  state: { opened: number; time: number };
  token: string;
  send: (value: unknown) => void;
  fromPage: () => void;
  fromInterface: (changes?: Record<string, unknown>) => void;
  listeners: () => number;
}

async function started(shortcut = 'Mod+Alt+,', files: Record<string, unknown> = { 'page/settings-keys.js': 'BUNDLE' }): Promise<Setup> {
  const container = new FakeElement('div');
  const webview = new FakeElement('webview', { tab_id: '1' });
  container.append(webview);
  const document = new DomDocument();
  Object.assign(document, { querySelector: (): FakeElement => container });
  let listeners: Listener[] = [];
  const chromeApi = {
    runtime: {
      onMessage: {
        addListener: (listener: Listener): void => void listeners.push(listener),
        removeListener: (listener: Listener): void => void (listeners = listeners.filter((known) => known !== listener)),
      },
    },
  } as unknown as ChromeApi;
  const sink = new SilentSink();
  const context = {
    document,
    selectors: new SelectorCatalog({ webviewContainer: '#webviews', tabWebview: 'webview[tab_id]' }, 'test'),
    runtime: new BrowserRuntime(chromeApi),
    payload: new FakeLoader(files),
    logger: new Logger('test', sink),
  } as unknown as ForwardedKeysContext;
  const state = { opened: 0, time: 1000 };
  const keys = new SettingsKeys(context, {
    pattern: ShortcutPattern.parse(shortcut) as ShortcutPattern,
    shortcut,
    open: (): void => void (state.opened += 1),
    now: (): number => state.time,
  });
  await keys.start();
  await settle();
  const token = /"token":"([^"]+)"/.exec(webview.executed[0] ?? '')?.[1] ?? '';
  const send = (value: unknown): void => listeners.forEach((listener) => listener(value));
  const fromPage = (): void => send({ type: SETTINGS_KEY_MESSAGE_TYPE, token });
  const fromInterface = (changes: Record<string, unknown> = {}): void =>
    document.emit('keydown', { code: 'Comma', metaKey: true, ctrlKey: false, altKey: true, shiftKey: false, preventDefault: (): void => undefined, stopImmediatePropagation: (): void => undefined, ...changes });
  return { keys, webview, sink, state, token, send, fromPage, fromInterface, listeners: (): number => listeners.length };
}

test('opens the settings page on a shortcut forwarded by a page', async () => {
  const setup = await started();
  assert.deepEqual(setup.webview.executed, [`BUNDLE\nVivArcDiSettingsKeys.install({"token":"${setup.token}","shortcut":"Mod+Alt+,"});`]);
  assert.notEqual(setup.token, '');
  setup.fromPage();
  assert.equal(setup.state.opened, 1);
  setup.state.time += DUPLICATE_MS + 1;
  setup.webview.dispatch('consolemessage', { message: `${SETTINGS_KEY_CONSOLE_PREFIX}${JSON.stringify({ type: SETTINGS_KEY_MESSAGE_TYPE, token: setup.token })}` });
  assert.equal(setup.state.opened, 2);
  setup.keys.stop();
});

test('ignores a settings shortcut with a foreign token', async () => {
  const setup = await started();
  setup.send({ type: SETTINGS_KEY_MESSAGE_TYPE, token: 'foreign' });
  setup.send({ type: SETTINGS_KEY_MESSAGE_TYPE });
  setup.send({ type: 'vivarcdi-archive', token: setup.token });
  setup.webview.dispatch('consolemessage', { message: `${SETTINGS_KEY_CONSOLE_PREFIX}not json` });
  assert.equal(setup.state.opened, 0);
  setup.keys.stop();
});

test('keeps the settings shortcut when page scripts are missing', async () => {
  const setup = await started('Mod+Alt+,', {});
  assert.deepEqual(setup.sink.lines.map(([level]) => level), ['warn']);
  assert.ok(setup.sink.lines[0]?.includes(SCRIPT_MISSING_WARNING));
  setup.fromInterface();
  assert.equal(setup.state.opened, 1);
  setup.keys.stop();
});

test('removes the settings page script on stop', async () => {
  const setup = await started();
  assert.equal(setup.listeners(), 1);
  setup.keys.stop();
  assert.equal(setup.webview.executed.at(-1), 'globalThis.VivArcDiSettingsKeys?.uninstall();');
  assert.equal(setup.listeners(), 0);
  assert.equal(setup.webview.listenerCount(), 0);
  setup.fromInterface();
  assert.equal(setup.state.opened, 0);
});

test('does not forward a shortcut without Mod or Alt', async () => {
  const setup = await started('Shift+s');
  assert.deepEqual(setup.webview.executed, []);
  assert.equal(setup.listeners(), 0);
  setup.fromInterface({ code: 'KeyS', metaKey: false, altKey: false, shiftKey: true });
  assert.equal(setup.state.opened, 1);
  setup.keys.stop();

  for (const shortcut of ['Mod+s', 'Alt+s']) {
    const forwarded = await started(shortcut);
    assert.equal(forwarded.webview.executed.length, 1, shortcut);
    forwarded.keys.stop();
  }
});

test('opens once when the interface and a page report the same press', async () => {
  const setup = await started();
  setup.fromInterface();
  setup.state.time += DUPLICATE_MS - 1;
  setup.fromPage();
  assert.equal(setup.state.opened, 1);
  setup.state.time += 1;
  setup.fromPage();
  assert.equal(setup.state.opened, 2);
  setup.fromInterface();
  assert.equal(setup.state.opened, 2);
  setup.fromPage();
  assert.equal(setup.state.opened, 3);
  setup.keys.stop();
});
