import { test } from 'node:test';
import assert from 'node:assert/strict';

interface Toolbar {
  id: string;
  name: string;
  actionType: string;
  enabled: boolean;
  visible: boolean;
  badgeText: string;
  badgeTooltip: string;
}

interface ExtensionsShape {
  available(): boolean;
  toolbarExtensions(): Promise<Toolbar[]>;
  iconUrl(id: string, size: number): string;
  execute(id: string, windowId: number): Promise<{ popupUrl?: string }>;
  installed(): Promise<Installed[]>;
  setEnabled(id: string, enabled: boolean): Promise<void>;
  showExtensionOptions(id: string, windowId: number): Promise<void>;
}

interface Installed {
  id: string;
  name: string;
  type: string;
  enabled: boolean;
  mayDisable: boolean;
  optionsUrl: string;
}

interface ChromeStub {
  management?: {
    getAll?: (callback: (list: Installed[]) => void) => void;
    setEnabled?: (id: string, enabled: boolean, callback: () => void) => void;
  };
  runtime?: { lastError?: { message: string } | undefined };
}

interface VivaldiStub {
  extensionActionUtils?: {
    getToolbarExtensions(callback: (list: Toolbar[]) => void): void;
    executeExtensionAction(id: string, windowId: number, callback: (result?: { popupUrl?: string }) => void): void;
    showExtensionOptions(...args: unknown[]): void;
  };
}

interface Source {
  BrowserExtensions: new (chromeApi: ChromeStub | undefined, vivaldiApi: VivaldiStub | undefined) => ExtensionsShape;
}

async function loadSource(): Promise<Source> {
  return (await import(new URL('../../../src/core/browser/BrowserExtensions.js', import.meta.url).href)) as Source;
}

const ENTRY: Toolbar = {
  id: 'abc',
  name: 'Abc',
  actionType: 'browserAction',
  enabled: true,
  visible: true,
  badgeText: '2',
  badgeTooltip: 'Abc tip',
};

const INSTALLED: Installed = {
  id: 'abc',
  name: 'Abc',
  type: 'extension',
  enabled: true,
  mayDisable: true,
  optionsUrl: 'chrome-extension://abc/options.html',
};

interface Calls {
  executed: Array<[string, number]>;
  enabled: Array<[string, boolean]>;
  options: unknown[][];
}

function apis(
  lastError?: { message: string },
  result?: { popupUrl?: string },
): { chromeApi: ChromeStub; vivaldiApi: VivaldiStub; calls: Calls } {
  const calls: Calls = { executed: [], enabled: [], options: [] };
  const management: ChromeStub['management'] = {
    getAll: (callback) => callback([INSTALLED]),
    setEnabled: (id, enabled, callback) => {
      calls.enabled.push([id, enabled]);
      callback();
    },
  };
  const chromeApi: ChromeStub = { management, runtime: { lastError } };
  const vivaldiApi: VivaldiStub = {
    extensionActionUtils: {
      getToolbarExtensions: (callback) => callback([ENTRY]),
      executeExtensionAction: (id, windowId, callback) => {
        calls.executed.push([id, windowId]);
        callback(result);
      },
      showExtensionOptions: (...args) => void calls.options.push(args),
    },
  };
  return { chromeApi, vivaldiApi, calls };
}

test('reports that the extension api is missing', async () => {
  const { BrowserExtensions } = await loadSource();
  const { chromeApi, vivaldiApi } = apis();
  assert.equal(new BrowserExtensions(chromeApi, vivaldiApi).available(), true);
  assert.equal(new BrowserExtensions(undefined, undefined).available(), false);
  assert.equal(new BrowserExtensions(chromeApi, undefined).available(), false);
  assert.equal(new BrowserExtensions(undefined, vivaldiApi).available(), false);
  assert.equal(new BrowserExtensions({ runtime: {} }, vivaldiApi).available(), false);
  await assert.rejects(new BrowserExtensions(undefined, undefined).toolbarExtensions(), /not available/);
  await assert.rejects(new BrowserExtensions(undefined, undefined).execute('abc', 1), /not available/);
});

test('lists the extensions of the toolbar', async () => {
  const { BrowserExtensions } = await loadSource();
  const { chromeApi, vivaldiApi } = apis();
  assert.deepEqual(await new BrowserExtensions(chromeApi, vivaldiApi).toolbarExtensions(), [ENTRY]);
});

test('rejects the toolbar list with the last error of the api', async () => {
  const { BrowserExtensions } = await loadSource();
  const { chromeApi, vivaldiApi } = apis({ message: 'boom' });
  await assert.rejects(new BrowserExtensions(chromeApi, vivaldiApi).toolbarExtensions(), /boom/);
});

test('extension icons match the closest declared size', async () => {
  const { BrowserExtensions } = await loadSource();
  const { chromeApi, vivaldiApi } = apis();
  const extensions = new BrowserExtensions(chromeApi, vivaldiApi);
  assert.equal(extensions.iconUrl('abc', 16), 'chrome://extension-icon/abc/16/2');
  assert.equal(extensions.iconUrl('abc', 32), 'chrome://extension-icon/abc/32/2');
});

test('runs the action of an extension in a window and returns the popup it gives', async () => {
  const { BrowserExtensions } = await loadSource();
  const plain = apis();
  assert.deepEqual(await new BrowserExtensions(plain.chromeApi, plain.vivaldiApi).execute('abc', 7), {});
  assert.deepEqual(plain.calls.executed, [['abc', 7]]);
  const popup = apis(undefined, { popupUrl: 'chrome-extension://abc/popup.html' });
  assert.deepEqual(await new BrowserExtensions(popup.chromeApi, popup.vivaldiApi).execute('abc', 7), {
    popupUrl: 'chrome-extension://abc/popup.html',
  });
});

test('rejects the action with the last error of the api', async () => {
  const { BrowserExtensions } = await loadSource();
  const { chromeApi, vivaldiApi } = apis({ message: 'boom' });
  await assert.rejects(new BrowserExtensions(chromeApi, vivaldiApi).execute('abc', 7), /boom/);
});

test('lists every installed item as the management api gives it', async () => {
  const { BrowserExtensions } = await loadSource();
  const { chromeApi, vivaldiApi } = apis();
  assert.deepEqual(await new BrowserExtensions(chromeApi, vivaldiApi).installed(), [INSTALLED]);
});

test('turns an extension off and on', async () => {
  const { BrowserExtensions } = await loadSource();
  const { chromeApi, vivaldiApi, calls } = apis();
  const extensions = new BrowserExtensions(chromeApi, vivaldiApi);
  await extensions.setEnabled('abc', false);
  await extensions.setEnabled('abc', true);
  assert.deepEqual(calls.enabled, [['abc', false], ['abc', true]]);
});

test('opens the options of an extension with its id and the window id only', async () => {
  const { BrowserExtensions } = await loadSource();
  const { chromeApi, vivaldiApi, calls } = apis();
  await new BrowserExtensions(chromeApi, vivaldiApi).showExtensionOptions('abc', 7);
  assert.deepEqual(calls.options, [['abc', 7]]);
});

test('rejects the management calls with the last error of the api', async () => {
  const { BrowserExtensions } = await loadSource();
  const { chromeApi, vivaldiApi } = apis({ message: 'boom' });
  const extensions = new BrowserExtensions(chromeApi, vivaldiApi);
  await assert.rejects(extensions.installed(), /boom/);
  await assert.rejects(extensions.setEnabled('abc', false), /boom/);
  await assert.rejects(extensions.showExtensionOptions('abc', 7), /boom/);
});

test('rejects the management calls without the api', async () => {
  const { BrowserExtensions } = await loadSource();
  const extensions = new BrowserExtensions(undefined, undefined);
  await assert.rejects(extensions.installed(), /not available/);
  await assert.rejects(extensions.setEnabled('abc', false), /not available/);
  await assert.rejects(extensions.showExtensionOptions('abc', 7), /not available/);
});

test('browser extensions changes an extension only through set enabled', async () => {
  const { BrowserExtensions } = await loadSource();
  const names = Object.getOwnPropertyNames(BrowserExtensions.prototype).sort();
  assert.deepEqual(names, [
    'available',
    'constructor',
    'execute',
    'iconUrl',
    'installed',
    'setEnabled',
    'showExtensionOptions',
    'toolbarExtensions',
  ]);
});
