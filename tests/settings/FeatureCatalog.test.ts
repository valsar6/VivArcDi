import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { PayloadSource } from '../../src/core/boot/ResourceLoader.js';
import { FeatureCatalog } from '../../src/settings/FeatureCatalog.js';
import { FEATURE_TEXTS } from '../../src/settings/sections/FeatureTexts.js';
import { groupOf } from '../../src/settings/FeatureGroups.js';

const CONFIG = JSON.parse(readFileSync(new URL('../../src/config.json', import.meta.url), 'utf8')) as unknown;

const shipped: PayloadSource = {
  url: (path) => path,
  json: <T>(): Promise<T> => Promise.resolve(CONFIG as T),
  text: () => Promise.resolve(''),
};

test('unread-dot is listed in the Settings features', async () => {
  const entries = await new FeatureCatalog(shipped).read();
  const entry = entries.find((candidate) => candidate.id === 'unread-dot');
  assert.ok(entry !== undefined);
  assert.equal(entry.enabled, false);
  assert.notEqual(entry.explanation, '');
  assert.equal(groupOf('unread-dot'), 'sidebar');
});

test('drag-split is listed in the Settings features, on, in the tabs group', async () => {
  const entries = await new FeatureCatalog(shipped).read();
  const entry = entries.find((candidate) => candidate.id === 'drag-split');
  assert.ok(entry !== undefined);
  assert.equal(entry.enabled, true);
  assert.notEqual(entry.explanation, '');
  assert.equal(groupOf('drag-split'), 'tabs');
});

test('names the features by what they do', async () => {
  const modules = { ...(CONFIG as { modules: Record<string, unknown> }).modules, 'brand-new-module': { enabled: true } };
  const source: PayloadSource = { ...shipped, json: <T>(): Promise<T> => Promise.resolve({ modules } as T) };
  const names = new Map((await new FeatureCatalog(source).read()).map(({ id, name }) => [id, name]));
  assert.equal(names.get('sidebar-look'), 'Arc look');
  assert.equal(names.get('call-pip'), 'Calls in a small window');
  assert.equal(names.get('brand-new-module'), 'Brand new module');
  assert.deepEqual(Object.keys((CONFIG as { modules: object }).modules).filter((id) => !(id in FEATURE_TEXTS)), [], 'every module has a name of its own');
});
