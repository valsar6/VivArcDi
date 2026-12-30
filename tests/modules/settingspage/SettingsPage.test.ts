import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { ModuleContext } from '../../../src/core/boot/Module.js';
import { BrowserRuntime } from '../../../src/core/browser/BrowserRuntime.js';
import type { ChromeApi } from '../../../src/core/browser/BrowserTabs.js';
import { BrowserPrefs } from '../../../src/core/browser/BrowserPrefs.js';
import { Notices } from '../../../src/core/dom/Notices.js';
import { SelectorCatalog } from '../../../src/core/dom/SelectorCatalog.js';
import { Logger } from '../../../src/core/support/Logger.js';
import { SETTINGS_PAGE_OPTIONS, type SettingsPageOptions } from '../../../src/modules/settingspage/SettingsPageOptions.js';
import { OPEN_FAILED_TEXT } from '../../../src/modules/settingspage/SettingsOpener.js';
import { SettingsPage } from '../../../src/modules/settingspage/SettingsPage.js';
import { SETTINGS_BUTTON_ATTRIBUTE } from '../../../src/modules/settingspage/SettingsButton.js';
import { LibraryEntries } from '../../../src/shared/library/LibraryEntries.js';
import { FakeLoader, RecordingToast, SilentSink } from '../../loader/fakes.js';
import { DomDocument } from '../../core/dom.js';

const ORIGIN = 'chrome-extension://abc';
const CATALOG_FILE = 'src/selectors/8.1.json';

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

afterEach(() => {
  Object.assign(globalThis, { MutationObserver: savedObserver });
});

class KeyDocument extends DomDocument {
  public location = { origin: ORIGIN };
}

class RuntimeChrome {
  public messages: unknown[] = [];
  public connects: unknown[] = [];
  public api: ChromeApi;

  constructor(incognito = false) {
    this.api = {
      runtime: {
        onMessage: { addListener: (l: unknown): void => void this.messages.push(l), removeListener: (l: unknown): void => void (this.messages = this.messages.filter((known) => known !== l)) },
        onConnect: { addListener: (l: unknown): void => void this.connects.push(l), removeListener: (l: unknown): void => void (this.connects = this.connects.filter((known) => known !== l)) },
      },
      windows: {
        create: (): void => undefined,
        getCurrent: (callback: (info: { id: number; incognito: boolean }) => void): void => callback({ id: 1, incognito }),
      },
    } as unknown as ChromeApi;
  }
}

const testCatalog = (): SelectorCatalog =>
  new SelectorCatalog({ panelBar: '#panels #switch .toolbar-panel', browser: '#browser', webviewContainer: '#webviews', tabWebview: 'webview' }, 'test');

const realCatalog = (): SelectorCatalog =>
  new SelectorCatalog(JSON.parse(readFileSync(CATALOG_FILE, 'utf8')) as Record<string, string>, '8.1');

interface Setup {
  context: ModuleContext<SettingsPageOptions>;
  document: KeyDocument;
  toast: RecordingToast;
  sink: SilentSink;
  created: unknown[];
}

function setUp(
  tabs: { available: boolean; create: (properties: unknown) => Promise<unknown> },
  fakeChrome: ChromeApi = new RuntimeChrome().api,
  optionValues: Partial<SettingsPageOptions> = {},
  catalog: SelectorCatalog = testCatalog(),
): Setup {
  const document = new KeyDocument();
  const toast = new RecordingToast();
  const sink = new SilentSink();
  const created: unknown[] = [];
  Object.assign(document.list, { querySelectorAll: (): never[] => [] });
  const context = {
    document,
    selectors: catalog,
    logger: new Logger('test', sink),
    options: { ...SETTINGS_PAGE_OPTIONS.defaults, ...optionValues },
    notices: new Notices(toast),
    runtime: new BrowserRuntime(fakeChrome),
    prefs: new BrowserPrefs(undefined),
    payload: new FakeLoader({ 'page/settings-keys.js': 'code' }),
    tabs: { available: tabs.available, create: (properties: unknown): Promise<unknown> => (created.push(properties), tabs.create(properties)) },
  } as unknown as ModuleContext<SettingsPageOptions>;
  return { context, document, toast, sink, created };
}

const press = (document: KeyDocument): void =>
  document.emit('keydown', { key: ',', code: 'Comma', metaKey: true, ctrlKey: false, altKey: true, shiftKey: false, preventDefault: (): void => undefined, stopImmediatePropagation: (): void => undefined });

const settle = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

test('starts normally when the settings page is missing', async () => {
  const refused = setUp({ available: true, create: () => Promise.reject(new Error('no such file')) });
  const module = new SettingsPage();
  module.start(refused.context);
  press(refused.document);
  await settle();
  assert.deepEqual(refused.sink.lines.map(([level]) => level), ['warn']);
  assert.deepEqual(refused.toast.shown, [{ text: OPEN_FAILED_TEXT, kind: 'error' }]);
  module.stop();

  const absent = setUp({ available: false, create: () => Promise.resolve({}) });
  const second = new SettingsPage();
  second.start(absent.context);
  press(absent.document);
  await settle();
  assert.deepEqual(absent.created, []);
  assert.deepEqual(absent.sink.lines.map(([level]) => level), ['warn']);
  assert.equal(absent.toast.shown.length, 1);
  second.stop();

  const working = setUp({ available: true, create: () => Promise.resolve({}) });
  const third = new SettingsPage();
  third.start(working.context);
  press(working.document);
  await settle();
  assert.deepEqual(working.created, [{ url: `${ORIGIN}/vivarcdi/settings/settings.html` }]);
  assert.deepEqual(working.toast.shown, []);
  third.stop();
});

test('answers the settings page through one listener on the window runtime', async () => {
  const chrome = new RuntimeChrome();
  const { context } = setUp({ available: true, create: () => Promise.resolve({}) }, chrome.api);
  const module = new SettingsPage();
  module.start(context);
  assert.equal(chrome.messages.length, 1);
  assert.equal(chrome.connects.length, 1);
  const reply = await new Promise((resolve) => {
    const handled = (chrome.messages[0] as (m: unknown, s: unknown, r: (value: unknown) => void) => boolean)({ vivarcdi: 'window-prefs', call: 'get', key: 'vivaldi.other' }, {}, resolve);
    assert.equal(handled, true);
  });
  assert.deepEqual(reply, { ok: false, error: 'refused', message: 'the preference "vivaldi.other" is not on the allow-list' });
  module.stop();
  assert.equal(chrome.messages.length, 0);
  assert.equal(chrome.connects.length, 0);
});

test('starts without the bridge when the window runtime has no messages', () => {
  const { context, sink } = setUp({ available: true, create: () => Promise.resolve({}) }, {});
  const module = new SettingsPage();
  module.start(context);
  assert.deepEqual(sink.lines.map(([level]) => level), ['warn']);
  module.stop();
});

test('draws no settings button when its option is off', async () => {
  const setup = setUp({ available: true, create: () => Promise.resolve({}) }, undefined, { button: false });
  const module = new SettingsPage();
  module.start(setup.context);
  await settle();
  assert.equal(setup.document.created.some((node) => node.hasAttribute(SETTINGS_BUTTON_ATTRIBUTE)), false);
  press(setup.document);
  await settle();
  assert.deepEqual(setup.created, [{ url: `${ORIGIN}/vivarcdi/settings/settings.html` }]);
  module.stop();
});

test('the settings button shows only where library does not', async () => {
  const catalog = realCatalog();
  assert.ok(catalog.get('panelBar').startsWith('#panels #switch '));

  const normal = setUp({ available: true, create: () => Promise.resolve({}) }, new RuntimeChrome(false).api, {}, catalog);
  const module = new SettingsPage();
  module.start(normal.context);
  await settle();
  assert.equal(normal.document.created.some((node) => node.hasAttribute(SETTINGS_BUTTON_ATTRIBUTE)), true);
  assert.equal(LibraryEntries.of(normal.document).get('settings')?.id, 'settings');
  module.stop();
  assert.equal(LibraryEntries.of(normal.document).get('settings'), undefined);

  const hidden = setUp({ available: true, create: () => Promise.resolve({}) }, new RuntimeChrome(true).api, {}, catalog);
  const privateModule = new SettingsPage();
  privateModule.start(hidden.context);
  await settle();
  assert.equal(hidden.document.created.some((node) => node.hasAttribute(SETTINGS_BUTTON_ATTRIBUTE)), false);
  assert.equal(LibraryEntries.of(hidden.document).get('settings')?.id, 'settings');
  privateModule.stop();
});
