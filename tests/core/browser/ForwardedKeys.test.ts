import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { BrowserRuntime } from '../../../src/core/browser/BrowserRuntime.js';
import type { ChromeApi } from '../../../src/core/browser/BrowserTabs.js';
import { ForwardedKeys } from '../../../src/core/browser/ForwardedKeys.js';
import type { ForwardedKeysContext } from '../../../src/core/browser/ForwardedKeys.js';
import { SelectorCatalog } from '../../../src/core/dom/SelectorCatalog.js';
import { Logger } from '../../../src/core/support/Logger.js';
import { SilentSink } from '../../loader/fakes.js';
import { FakeElement } from '../../modules/peek/fakes.js';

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

function setUp(): { forwarded: ForwardedKeys; webview: FakeElement; listeners: unknown[]; load: () => void } {
  const container = new FakeElement('div');
  const webview = new FakeElement('webview', { tab_id: '1' });
  container.append(webview);
  const listeners: unknown[] = [];
  const chromeApi = {
    runtime: { onMessage: { addListener: (listener: unknown): void => void listeners.push(listener), removeListener: (): void => void listeners.pop() } },
  } as unknown as ChromeApi;
  let load: () => void = () => undefined;
  const bundle = new Promise<string>((resolve) => {
    load = (): void => resolve('BUNDLE');
  });
  const context = {
    document: { querySelector: (): FakeElement => container },
    selectors: new SelectorCatalog({ webviewContainer: '#webviews', tabWebview: 'webview[tab_id]' }, 'test'),
    runtime: new BrowserRuntime(chromeApi),
    payload: { text: (): Promise<string> => bundle },
    logger: new Logger('test', new SilentSink()),
  } as unknown as ForwardedKeysContext;
  const forwarded = new ForwardedKeys(context, { path: 'page/some-keys.js', globalName: 'SomeKeys', argument: { token: 't' }, purpose: 'some shortcut', onMessage: (): void => undefined });
  return { forwarded, webview, listeners, load };
}

test('forwarded keys inject nothing after stop', async () => {
  const stopped = setUp();
  const starting = stopped.forwarded.start();
  stopped.forwarded.stop();
  stopped.load();
  await starting;
  await settle();
  assert.deepEqual(stopped.webview.executed, []);
  assert.equal(stopped.listeners.length, 0);

  const running = setUp();
  const started = running.forwarded.start();
  running.load();
  await started;
  await settle();
  assert.deepEqual(running.webview.executed, ['BUNDLE\nSomeKeys.install({"token":"t"});']);
  assert.equal(running.listeners.length, 1);
  running.forwarded.stop();
  assert.equal(running.webview.executed.at(-1), 'globalThis.SomeKeys?.uninstall();');
  assert.equal(running.listeners.length, 0);
});
