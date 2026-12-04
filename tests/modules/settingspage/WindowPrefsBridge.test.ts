import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BrowserPrefs } from '../../../src/core/browser/BrowserPrefs.js';
import type { PrefsApi } from '../../../src/core/browser/BrowserPrefs.js';
import { Logger } from '../../../src/core/support/Logger.js';
import { WORKSPACE_NAME_PREF } from '../../../src/modules/workspacelabel/WorkspaceLabel.js';
import { BridgeListener } from '../../../src/modules/settingspage/BridgeListener.js';
import type { WindowRuntime } from '../../../src/modules/settingspage/BridgeListener.js';
import { WINDOW_PREF_KEYS, WINDOW_PREFS_CHANNEL, WindowPrefsBridge } from '../../../src/modules/settingspage/WindowPrefsBridge.js';
import type { BridgeReply } from '../../../src/modules/settingspage/bridge/BridgeProtocol.js';
import { WEBSITE_APPEARANCE_PREF } from '../../../src/modules/settingspage/bridge/WebsiteAppearancePref.js';
import { SilentSink } from '../../loader/fakes.js';

type MessageListener = (message: unknown, sender: unknown, reply: (reply: BridgeReply) => void) => boolean;

class FakeRuntime implements WindowRuntime {
  public messages: MessageListener[] = [];
  public onMessage = {
    addListener: (listener: MessageListener): void => void this.messages.push(listener),
    removeListener: (): void => undefined,
  };
  public onConnect = { addListener: (): void => undefined, removeListener: (): void => undefined };
  public ask(message: unknown): Promise<BridgeReply | 'ignored'> {
    return new Promise((resolve) => {
      const answered = this.messages.map((listener) => listener(message, {}, resolve));
      if (!answered.some(Boolean)) {
        resolve('ignored');
      }
    });
  }
}

interface Setup {
  runtime: FakeRuntime;
  stored: Map<string, unknown>;
  writes: Array<{ path: string; value: unknown }>;
  sink: SilentSink;
}

function setUp(options: { priv?: boolean; settable?: boolean; present?: boolean } = {}): Setup {
  const stored = new Map<string, unknown>([[WORKSPACE_NAME_PREF, true], ['vivaldi.other', 'secret']]);
  const writes: Array<{ path: string; value: unknown }> = [];
  const api: PrefsApi = {
    get: (key, callback): void => callback({ value: stored.get(key) }),
    set: options.settable === false ? undefined : (change): void => void writes.push(change),
  };
  const prefs = new BrowserPrefs(options.present === false ? undefined : api);
  const sink = new SilentSink();
  const listener = new BridgeListener();
  new WindowPrefsBridge(listener, prefs, { isPrivateWindow: (): Promise<boolean> => Promise.resolve(options.priv === true) }, new Logger('test', sink)).start();
  const runtime = new FakeRuntime();
  listener.attach(runtime);
  return { runtime, stored, writes, sink };
}

const request = (call: string, key: string, value?: unknown): unknown => ({ vivarcdi: WINDOW_PREFS_CHANNEL, call, key, value });

test('allows only listed window preferences', async () => {
  const { runtime, writes, sink } = setUp();
  assert.deepEqual(WINDOW_PREF_KEYS, [WORKSPACE_NAME_PREF, WEBSITE_APPEARANCE_PREF]);
  assert.deepEqual(await runtime.ask(request('get', WORKSPACE_NAME_PREF)), { ok: true, value: true });
  assert.deepEqual(await runtime.ask(request('set', WORKSPACE_NAME_PREF, false)), { ok: true, value: undefined });
  assert.deepEqual(writes, [{ path: WORKSPACE_NAME_PREF, value: false }]);
  const read = await runtime.ask(request('get', 'vivaldi.other'));
  assert.deepEqual(read, { ok: false, error: 'refused', message: 'the preference "vivaldi.other" is not on the allow-list' });
  const write = await runtime.ask(request('set', 'vivaldi.other', 1));
  assert.equal(write !== 'ignored' && write.ok === false && write.error, 'refused');
  assert.deepEqual(writes, [{ path: WORKSPACE_NAME_PREF, value: false }]);
  assert.deepEqual(sink.lines.map(([level]) => level), ['warn', 'warn']);
});

test('writes no window preference in a private window', async () => {
  const { runtime, writes, sink } = setUp({ priv: true });
  const refused = await runtime.ask(request('set', WORKSPACE_NAME_PREF, false));
  assert.equal(refused !== 'ignored' && refused.ok === false && refused.error, 'private');
  assert.deepEqual(writes, []);
  assert.deepEqual(await runtime.ask(request('get', WORKSPACE_NAME_PREF)), { ok: true, value: true });
  assert.deepEqual(sink.lines.map(([level]) => level), ['warn']);
});

test('answers unavailable when the preferences cannot be read or set', async () => {
  const absent = await setUp({ present: false }).runtime.ask(request('get', WORKSPACE_NAME_PREF));
  assert.equal(absent !== 'ignored' && absent.ok === false && absent.error, 'unavailable');
  const fixed = setUp({ settable: false });
  const refused = await fixed.runtime.ask(request('set', WORKSPACE_NAME_PREF, false));
  assert.equal(refused !== 'ignored' && refused.ok === false && refused.error, 'unavailable');
  assert.deepEqual(fixed.writes, []);
});

test('refuses an unknown window preference call', async () => {
  const reply = await setUp().runtime.ask(request('delete', WORKSPACE_NAME_PREF));
  assert.equal(reply !== 'ignored' && reply.ok === false && reply.error, 'unknown-call');
});
