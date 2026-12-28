import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DIAGNOSTIC_FORMAT, DIAGNOSTIC_KEY } from '../../src/core/boot/BootDiagnostic.js';
import { SettingsOverrides } from '../../src/settings/SettingsOverrides.js';
import { SETTINGS_KEY } from '../../src/settings/SettingsChoices.js';
import { createApp, runtimeAnswering, summaryOf } from './boot.js';
import type { SaveOutcome, SavingStorage } from '../../src/core/browser/SavingStorage.js';

class Keeping implements SavingStorage {
  public readonly mode = 'persistent';
  public items = new Map<string, string>();
  public saves: string[] = [];

  public getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }

  public setItem(key: string, value: string): void {
    this.items.set(key, value);
  }

  public async save(key: string, value: string): Promise<SaveOutcome> {
    this.saves.push(key);
    this.items.set(key, value);
    return 'saved';
  }

  public reload(): Promise<void> {
    return Promise.resolve();
  }

  public watch(): () => void {
    return (): void => undefined;
  }
}

test('saves the boot summary for the settings page', async () => {
  const storage = new Keeping();
  const { app, sink } = createApp({ storage });
  await app.start();
  const text = DIAGNOSTIC_FORMAT.decode(storage.items.get(DIAGNOSTIC_KEY) ?? null);
  assert.equal(text.status, 'current');
  assert.equal(text.value, summaryOf(sink)?.text);
});

test('saves no boot summary in a private window', async () => {
  const storage = new Keeping();
  const { app } = createApp({ storage, runtime: runtimeAnswering(async () => true) });
  await app.start();
  assert.deepEqual(storage.saves, []);
});

test('starts a module the settings page switched off as off, and one switched on as on', async () => {
  const storage = new Keeping();
  storage.items.set(SETTINGS_KEY, JSON.stringify({ waves: 'still-water', modules: { 'activation-marker': false, hidden: true } }));
  const { app } = createApp({ storage, overrides: new SettingsOverrides(), modules: { 'activation-marker': { enabled: true }, hidden: { enabled: false } } });
  await app.start();
  assert.deepEqual(app.startedModules, ['hidden']);
});

test('ignores the settings page switches in a private window', async () => {
  const storage = new Keeping();
  storage.items.set(SETTINGS_KEY, JSON.stringify({ waves: 'still-water', modules: { 'activation-marker': false } }));
  const { app } = createApp({ storage, overrides: new SettingsOverrides(), runtime: runtimeAnswering(async () => true), modules: { 'activation-marker': { enabled: true } } });
  await app.start();
  assert.deepEqual(app.startedModules, ['activation-marker']);
});
