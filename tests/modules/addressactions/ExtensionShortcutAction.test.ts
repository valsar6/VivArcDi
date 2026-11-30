import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { Logger } from '../../../src/core/support/Logger.js';
import { SilentSink } from '../../loader/fakes.js';
import {
  ExtensionButton,
  FakeExtensions,
  PointerFakes,
  SEQUENCE,
  extensionPopupGone,
  loadSource,
  toolbarExtension,
} from './fakes.js';
import type { ExtensionShortcutSource } from './fakes.js';

const pointers = new PointerFakes();
const WINDOW_ID = 7;

beforeEach(() => pointers.install());

afterEach(() => pointers.restore());

async function built(native: ExtensionButton | null): Promise<{
  action: InstanceType<ExtensionShortcutSource['ExtensionShortcutAction']>;
  extensions: FakeExtensions;
  sink: SilentSink;
}> {
  const { ExtensionShortcutAction } = await loadSource<ExtensionShortcutSource>('modules/addressactions/ExtensionShortcutAction');
  const extensions = new FakeExtensions();
  const sink = new SilentSink();
  const action = new ExtensionShortcutAction(
    toolbarExtension('abc'),
    extensions,
    (id) => (native !== null && native.dataset['name'] === id ? (native as unknown as HTMLElement) : null),
    async () => WINDOW_ID,
    new Logger('test', sink),
  );
  return { action, extensions, sink };
}

const warnings = (sink: SilentSink): unknown[] => sink.lines.filter(([level]) => level === 'warn').map((line) => line.at(-1));

test('extension shortcut runs the chosen action', async () => {
  const native = new ExtensionButton('abc');
  const { action, extensions, sink } = await built(native);
  assert.equal(action.id, 'extensionShortcut');
  assert.equal(action.needsAddress, false);
  await action.run({} as HTMLElement);
  assert.deepEqual(native.received, SEQUENCE);
  assert.deepEqual(extensions.executed, []);
  assert.deepEqual(warnings(sink), []);
});

test('extension shortcut falls back to the extension action only without a popup', async () => {
  const plain = await built(null);
  await plain.action.run({} as HTMLElement);
  assert.deepEqual(plain.extensions.executed, [['abc', WINDOW_ID]]);
  assert.deepEqual(warnings(plain.sink), []);
  const popup = await built(null);
  popup.extensions.result = { popupUrl: 'chrome-extension://abc/popup.html' };
  await popup.action.run({} as HTMLElement);
  assert.deepEqual(warnings(popup.sink), [extensionPopupGone('abc')]);
});
