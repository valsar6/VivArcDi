import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BrowserPrefs, type PrefsApi } from '../../../src/core/browser/BrowserPrefs.js';
import { FakePrefsApi } from '../prefs.js';

test('reads the value of a preference', async () => {
  const api = new FakePrefsApi();
  api.values.set('vivaldi.workspaces.list', [{ id: 1, name: 'A', icon: 'x' }]);
  assert.deepEqual(await new BrowserPrefs(api).get('vivaldi.workspaces.list'), [{ id: 1, name: 'A', icon: 'x' }]);
});

test('calls the listener only for the preference it follows', () => {
  const api = new FakePrefsApi();
  const prefs = new BrowserPrefs(api);
  let calls = 0;
  const stop = prefs.onChange('vivaldi.workspaces.list', () => (calls += 1));
  api.set({ path: 'other.pref', value: 1 });
  api.set({ path: 'vivaldi.workspaces.list', value: [] });
  assert.equal(calls, 1);
  stop();
  assert.equal(api.listeners.size, 0);
});

test('reports that preferences are missing', async () => {
  const prefs = new BrowserPrefs(undefined);
  assert.equal(prefs.available, false);
  assert.equal(prefs.canFollow, false);
  await assert.rejects(async () => prefs.get('x'), /not available/);
  assert.throws(() => prefs.onChange('x', () => undefined), /not available/);
  assert.throws(() => new BrowserPrefs(new FakePrefsApi(false)).onChange('x', () => undefined), /onChanged/);
});

class WritingApi implements PrefsApi {
  public changes: Array<{ path: string; value: unknown }> = [];

  public get(_key: string, callback: (result: { value?: unknown } | undefined) => void): void {
    callback(undefined);
  }

  public set = (change: { path: string; value: unknown }): void => {
    this.changes.push(change);
  };
}

test('writes a preference through the api', () => {
  const api = new WritingApi();
  const prefs = new BrowserPrefs(api);
  assert.equal(prefs.canSet, true);
  prefs.set('vivaldi.toolbars.tabbar_before', ['WorkspaceButton', 'Spacer']);
  prefs.set('vivaldi.toolbars.tabbar_after', []);
  assert.deepEqual(api.changes, [
    { path: 'vivaldi.toolbars.tabbar_before', value: ['WorkspaceButton', 'Spacer'] },
    { path: 'vivaldi.toolbars.tabbar_after', value: [] },
  ]);
});

test('reports that preferences cannot be written', () => {
  assert.equal(new BrowserPrefs(undefined).canSet, false);
  const readOnly: PrefsApi = { get: (_key, callback) => callback(undefined) };
  assert.equal(new BrowserPrefs(readOnly).canSet, false);
  assert.throws(() => new BrowserPrefs(undefined).set('x', 1), /not available/);
  assert.throws(() => new BrowserPrefs(readOnly).set('x', 1));
});
