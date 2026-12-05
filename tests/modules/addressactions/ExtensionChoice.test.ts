import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FakeExtensions, loadSource, toolbarExtension } from './fakes.js';
import type { ExtensionChoiceSource, ExtensionShortcutSource } from './fakes.js';
import { Logger } from '../../../src/core/support/Logger.js';
import { SilentSink } from '../../loader/fakes.js';

test('extension shortcut shows the first visible extension', async () => {
  const { ExtensionChoice } = await loadSource<ExtensionChoiceSource>('modules/addressactions/ExtensionChoice');
  const hidden = toolbarExtension('hidden', { visible: false });
  const off = toolbarExtension('off', { enabled: false });
  const first = toolbarExtension('first', { name: 'First', badgeTooltip: 'First tip' });
  const second = toolbarExtension('second');
  const list = [hidden, off, first, second];
  assert.equal(ExtensionChoice.pick(list, ''), first);
  assert.equal(ExtensionChoice.pick(list, 'second'), second);
  assert.equal(ExtensionChoice.pick(list, 'hidden'), first);
  assert.equal(ExtensionChoice.pick(list, 'off'), first);
  assert.equal(ExtensionChoice.pick(list, 'unknown'), first);
  assert.equal(ExtensionChoice.pick([hidden, off], ''), null);
  assert.equal(ExtensionChoice.pick([], 'second'), null);
  const { ExtensionShortcutAction } = await loadSource<ExtensionShortcutSource>('modules/addressactions/ExtensionShortcutAction');
  const extensions = new FakeExtensions(list);
  const logger = new Logger('test', new SilentSink());
  const shown = new ExtensionShortcutAction(first, extensions, () => null, async () => 1, logger, { toggle: (): void => undefined });
  assert.equal(shown.label, 'First tip');
  assert.ok(shown.icon.includes('chrome://extension-icon/first/16/0'));
  assert.ok(shown.icon.includes('chrome://extension-icon/first/32/0'));
  const plain = new ExtensionShortcutAction(second, extensions, () => null, async () => 1, logger, { toggle: (): void => undefined });
  assert.equal(plain.label, 'Extension second');
});

test('extension shortcut keeps its choice when pinning is not reported', async () => {
  const { ExtensionChoice } = await loadSource<ExtensionChoiceSource>('modules/addressactions/ExtensionChoice');
  const hidden = toolbarExtension('hidden', { visible: false });
  const off = toolbarExtension('off', { enabled: false });
  const first = toolbarExtension('first');
  const second = toolbarExtension('second');
  const list = [hidden, off, first, second];
  assert.ok(list.every((extension) => !('isOnToolbar' in extension)));
  assert.equal(ExtensionChoice.pick(list, 'second'), second);
  assert.equal(ExtensionChoice.pick(list, ''), first);
  assert.equal(ExtensionChoice.pick(list, 'hidden'), first);
});
