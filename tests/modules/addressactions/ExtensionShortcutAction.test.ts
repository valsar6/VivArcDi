import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Logger } from '../../../src/core/support/Logger.js';
import { SilentSink } from '../../loader/fakes.js';
import {
  ExtensionButton,
  FakeExtensions,
  extensionPopupGone,
  loadSource,
  toolbarExtension,
} from './fakes.js';
import type { ExtensionShortcutSource } from './fakes.js';

const WINDOW_ID = 7;

class RecordingWindow {
  public anchors: HTMLElement[] = [];

  public toggle(anchor: HTMLElement): void {
    this.anchors.push(anchor);
  }
}

async function built(native: ExtensionButton | null): Promise<{
  action: InstanceType<ExtensionShortcutSource['ExtensionShortcutAction']>;
  extensions: FakeExtensions;
  sink: SilentSink;
  popup: RecordingWindow;
}> {
  const { ExtensionShortcutAction } = await loadSource<ExtensionShortcutSource>('modules/addressactions/ExtensionShortcutAction');
  const extensions = new FakeExtensions();
  const sink = new SilentSink();
  const popup = new RecordingWindow();
  const action = new ExtensionShortcutAction(
    toolbarExtension('abc'),
    extensions,
    (id) => (native !== null && native.dataset['name'] === id ? (native as unknown as HTMLElement) : null),
    async () => WINDOW_ID,
    new Logger('test', sink),
    popup,
  );
  return { action, extensions, sink, popup };
}

const warnings = (sink: SilentSink): unknown[] => sink.lines.filter(([level]) => level === 'warn').map((line) => line.at(-1));

test('extension shortcut runs the action of its extension', async () => {
  const native = new ExtensionButton('abc');
  const { action, extensions, sink, popup } = await built(native);
  assert.equal(action.id, 'extensionShortcut');
  assert.equal(action.needsAddress, false);
  const anchor = {} as HTMLElement;
  await action.run(anchor);
  assert.deepEqual(popup.anchors, [anchor]);
  assert.deepEqual(native.received, []);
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

test('extension shortcut without a popup shows no popup window', async () => {
  const plain = await built(null);
  await plain.action.run({} as HTMLElement);
  assert.deepEqual(plain.popup.anchors, []);
  assert.deepEqual(plain.extensions.executed, [['abc', WINDOW_ID]]);
});

test('address actions open their popup window with the button as anchor', async () => {
  const native = new ExtensionButton('abc');
  const { action, popup } = await built(native);
  const anchor = {} as HTMLElement;
  await action.run(anchor);
  assert.deepEqual(popup.anchors, [anchor]);
  assert.deepEqual(native.received, []);
});
