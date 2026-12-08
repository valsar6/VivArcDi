import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { InstalledExtension, ToolbarExtension } from '../../../src/core/browser/BrowserExtensions.js';
import { ExtensionList } from '../../../src/modules/addressactions/ExtensionList.js';

const installed = (id: string, type = 'extension'): InstalledExtension =>
  ({ id, name: id, type, enabled: true, mayDisable: true, optionsUrl: '' });

const toolbar = (...ids: string[]): ToolbarExtension[] =>
  ids.map((id) => ({ id, name: id, actionType: 'browserAction', enabled: true, visible: true, badgeText: '', badgeTooltip: '' }));

const idsOf = (list: readonly InstalledExtension[]): string[] => list.map(({ id }) => id);

test('keeps only extensions and drops the own id', () => {
  const all = [installed('a'), installed('theme', 'theme'), installed('own'), installed('app', 'hosted_app'), installed('b')];
  assert.deepEqual(idsOf(ExtensionList.of(all, [], 'own')), ['a', 'b']);
});

test('orders by the toolbar, then the others as the management api lists them', () => {
  const all = [installed('a'), installed('b'), installed('c'), installed('d')];
  assert.deepEqual(idsOf(ExtensionList.of(all, toolbar('gone', 'c', 'a'), 'own')), ['c', 'a', 'b', 'd']);
  assert.deepEqual(idsOf(all), ['a', 'b', 'c', 'd']);
});
