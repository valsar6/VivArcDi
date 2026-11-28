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
}

interface ChromeStub {
  management?: object;
  runtime?: { lastError?: { message: string } | undefined };
}

interface VivaldiStub {
  extensionActionUtils?: {
    getToolbarExtensions(callback: (list: Toolbar[]) => void): void;
    executeExtensionAction(id: string, windowId: number, callback: (result?: { popupUrl?: string }) => void): void;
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

interface Calls {
  executed: Array<[string, number]>;
}

function apis(
  lastError?: { message: string },
  result?: { popupUrl?: string },
): { chromeApi: ChromeStub; vivaldiApi: VivaldiStub; calls: Calls } {
  const calls: Calls = { executed: [] };
  const chromeApi: ChromeStub = { management: {}, runtime: { lastError } };
  const vivaldiApi: VivaldiStub = {
    extensionActionUtils: {
      getToolbarExtensions: (callback) => callback([ENTRY]),
      executeExtensionAction: (id, windowId, callback) => {
        calls.executed.push([id, windowId]);
        callback(result);
      },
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

test('builds the icon url of an extension', async () => {
  const { BrowserExtensions } = await loadSource();
  const { chromeApi, vivaldiApi } = apis();
  const extensions = new BrowserExtensions(chromeApi, vivaldiApi);
  assert.equal(extensions.iconUrl('abc', 16), 'chrome://extension-icon/abc/16/0');
  assert.equal(extensions.iconUrl('abc', 32), 'chrome://extension-icon/abc/32/0');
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

test('browser extensions has no method that writes', async () => {
  const { BrowserExtensions } = await loadSource();
  const names = Object.getOwnPropertyNames(BrowserExtensions.prototype).sort();
  assert.deepEqual(names, ['available', 'constructor', 'execute', 'iconUrl', 'toolbarExtensions']);
});
