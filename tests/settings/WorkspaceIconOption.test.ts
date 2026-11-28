import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DomDocument, DomNode, asElement } from '../core/dom.js';
import { Logger } from '../../src/core/support/Logger.js';
import { SilentSink } from '../loader/fakes.js';
import { BridgeCallError } from '../../src/settings/BridgeCaller.js';
import { WavesSection } from '../../src/settings/sections/WavesSection.js';
import { WORKSPACE_NAME_PREF } from '../../src/shared/spaces/WorkspaceNamePref.js';
import { WorkspaceIconOption } from '../../src/settings/sections/WorkspaceIconOption.js';
import type { SettingsServices } from '../../src/settings/SettingsServices.js';
import type { WindowPrefsApi } from '../../src/modules/settingspage/bridge/WindowPrefsProtocol.js';
import type { WavesApi } from '../../src/modules/settingspage/bridge/WavesProtocol.js';

class FakePrefs implements WindowPrefsApi {
  public reads: string[] = [];
  public writes: Array<[string, unknown]> = [];
  public failure: Error | null = null;

  constructor(public value: unknown) {}

  public get = (key: string): Promise<unknown> => (this.reads.push(key), this.failure === null ? Promise.resolve(this.value) : Promise.reject(this.failure));
  public set = (key: string, value: unknown): Promise<void> => (this.writes.push([key, value]), Promise.resolve());
}

const settle = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));
const servicesOf = (priv = false): SettingsServices => ({ logger: new Logger('test', new SilentSink()), priv }) as unknown as SettingsServices;
const boxOf = (host: DomNode): DomNode => host.descendants().find((node) => node.tagName === 'INPUT') as DomNode;
const state = (box: DomNode): { checked: boolean; disabled: boolean } => box as unknown as { checked: boolean; disabled: boolean };

async function drawn(prefs: WindowPrefsApi, priv = false): Promise<DomNode> {
  const host = new DomNode('div', new DomDocument());
  new WorkspaceIconOption(prefs).render(asElement(host), servicesOf(priv));
  await settle();
  return host;
}

test('shows the workspace icon option from the current preference', async () => {
  const hidden = new FakePrefs(false);
  const host = await drawn(hidden);
  assert.deepEqual(hidden.reads, [WORKSPACE_NAME_PREF]);
  assert.equal(WORKSPACE_NAME_PREF, 'vivaldi.workspaces.button.show_name');
  assert.ok(host.descendants().some((node) => node.textContent === 'Show only the icon of the workspace'));
  assert.equal(state(boxOf(host)).checked, true);
  assert.equal(state(boxOf(host)).disabled, false);
  assert.equal(state(boxOf(await drawn(new FakePrefs(true)))).checked, false);
});

test('writes show_name from the workspace icon checkbox', async () => {
  const prefs = new FakePrefs(true);
  const box = boxOf(await drawn(prefs));
  state(box).checked = true;
  box.bubble({ type: 'change', target: box } as unknown as Event);
  state(box).checked = false;
  box.bubble({ type: 'change', target: box } as unknown as Event);
  await settle();
  assert.deepEqual(prefs.writes, [[WORKSPACE_NAME_PREF, false], [WORKSPACE_NAME_PREF, true]]);
});

test('leaves the waves alone when the workspace icon changes', async () => {
  const calls: string[] = [];
  const record = (name: string): void => void calls.push(name);
  const waves: WavesApi = {
    waves: () => (record('waves'), Promise.resolve([])),
    current: () => (record('current'), Promise.resolve(null)),
    needsConfirmation: () => (record('needsConfirmation'), Promise.resolve(false)),
    choose: () => (record('choose'), Promise.resolve()),
    onChange: () => (record('onChange'), (): void => undefined),
  };
  const prefs = new FakePrefs(true);
  const host = new DomNode('div', new DomDocument());
  new WavesSection(waves, new WorkspaceIconOption(prefs)).render(asElement(host), servicesOf());
  await settle();
  const before = [...calls];
  const box = boxOf(host);
  state(box).checked = true;
  box.bubble({ type: 'change', target: box } as unknown as Event);
  await settle();
  assert.deepEqual(prefs.writes, [[WORKSPACE_NAME_PREF, false]]);
  assert.deepEqual(calls, before);
});

test('disables the workspace icon option when preferences cannot be set', async () => {
  const missing = await drawn(new FakePrefs(undefined));
  assert.equal(state(boxOf(missing)).disabled, true);
  assert.equal(state(boxOf(missing)).checked, false);
  const refused = new FakePrefs(true);
  refused.failure = new BridgeCallError('unavailable', 'no answer from the window');
  assert.equal(state(boxOf(await drawn(refused))).disabled, true);
  assert.equal(state(boxOf(await drawn(new FakePrefs(false), true))).disabled, true);
  assert.ok(missing.descendants().some((node) => node.hasAttribute('data-vivarcdi-status') && node.textContent !== ''));
});
