import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BrowserRuntime } from '../../../src/core/browser/BrowserRuntime.js';
import type { ChromeApi } from '../../../src/core/browser/BrowserTabs.js';

function runtimeWith(getCurrent: (callback: (info?: unknown) => void) => void, lastError?: { message: string }): BrowserRuntime {
  const chromeApi = { windows: { create: (): void => undefined, getCurrent }, runtime: { lastError } } as unknown as ChromeApi;
  return new BrowserRuntime(chromeApi);
}

test('detects a private window', async () => {
  const runtime = runtimeWith((callback) => callback({ id: 7, incognito: true }));
  assert.equal(await runtime.isPrivateWindow(), true);
  assert.equal(await runtime.currentWindowId(), 7);
});

test('reports a normal window as normal', async () => {
  const runtime = runtimeWith((callback) => callback({ id: 3, incognito: false }));
  assert.equal(await runtime.isPrivateWindow(), false);
});

test('browser runtime reads the message of the last error', () => {
  assert.equal(runtimeWith(() => undefined).lastError, null);
  assert.equal(runtimeWith(() => undefined, { message: 'boom' }).lastError, 'boom');
  assert.equal(runtimeWith(() => undefined, {} as { message: string }).lastError, 'unknown error');
  assert.equal(new BrowserRuntime(undefined).lastError, null);
});

test('browser runtime gives the id of the extension that runs the document', () => {
  const chromeApi = { runtime: { id: 'abc' } } as unknown as ChromeApi;
  assert.equal(new BrowserRuntime(chromeApi).extensionId, 'abc');
  assert.equal(new BrowserRuntime(undefined).extensionId, '');
});

test('rejects when the window cannot be read', async () => {
  await assert.rejects(runtimeWith((callback) => callback(undefined), { message: 'boom' }).isPrivateWindow(), /boom/);
  await assert.rejects(new BrowserRuntime(undefined).isPrivateWindow(), /not available/);
  await assert.rejects(runtimeWith((callback) => callback({})).currentWindowId(), /no id/);
});

test('browser runtime listens to connections and to replies', () => {
  const connects: Array<(port: unknown) => void> = [];
  const messages: Array<(message: unknown, sender: unknown, reply: (value: unknown) => void) => boolean | void> = [];
  const chromeApi = {
    runtime: {
      onMessage: { addListener: (l: never): void => void messages.push(l), removeListener: (l: unknown): void => void messages.splice(messages.indexOf(l as never), 1) },
      onConnect: { addListener: (l: never): void => void connects.push(l), removeListener: (l: unknown): void => void connects.splice(connects.indexOf(l as never), 1) },
    },
  } as unknown as ChromeApi;
  const runtime = new BrowserRuntime(chromeApi);
  assert.equal(runtime.connectionsAvailable, true);
  const received: unknown[] = [];
  const stopConnect = runtime.onConnect((port) => void received.push(port));
  connects[0]?.('port');
  assert.deepEqual(received, ['port']);
  stopConnect();
  assert.equal(connects.length, 0);
  const replies: unknown[] = [];
  const stopMessage = runtime.onRequest((message, _sender, reply) => (reply(message), true));
  assert.equal(messages[0]?.('hello', {}, (value) => void replies.push(value)), true);
  assert.deepEqual(replies, ['hello']);
  stopMessage();
  assert.equal(messages.length, 0);
});

test('browser runtime refuses connections where chrome has none', () => {
  const runtime = new BrowserRuntime(undefined);
  assert.equal(runtime.connectionsAvailable, false);
  assert.throws(() => runtime.onConnect(() => undefined), /onConnect is not available/);
});

test('browser runtime reads the extension data of the window', async () => {
  const runtime = runtimeWith((callback) => callback({ id: 7, vivExtData: '{"tiles":{}}' }));
  assert.equal(await runtime.currentWindowData(), '{"tiles":{}}');
  assert.equal(await runtimeWith((callback) => callback({ id: 7 })).currentWindowData(), undefined);
  await assert.rejects(new BrowserRuntime(undefined).currentWindowData(), /not available/);
});
