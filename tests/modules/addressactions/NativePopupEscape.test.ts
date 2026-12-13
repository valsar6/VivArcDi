import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NativePopupEscape } from '../../../src/modules/addressactions/NativePopupEscape.js';
import { FakeClipboard, ManualTimers } from '../copyurl/fakes.js';
import { AddressElement, PointerFakes, SEQUENCE } from './fakes.js';
import { ModuleDocument } from './moduleFakes.js';

const pointers = new PointerFakes();

const POPUP = '[data-popup]';
const BUTTON = '[data-button]';

interface Scene {
  document: ModuleDocument;
  popup: AddressElement;
  button: AddressElement;
  timers: ManualTimers;
  escape: NativePopupEscape;
}

function scene(): Scene {
  const popup = new AddressElement('div');
  const button = new AddressElement('button');
  const document = new ModuleDocument({ [POPUP]: popup, [BUTTON]: button }, new FakeClipboard());
  const timers = new ManualTimers();
  const escape = new NativePopupEscape({
    document: document as unknown as Document,
    popup: POPUP,
    button: BUTTON,
    timers,
  });
  escape.start();
  return { document, popup, button, timers, escape };
}

test('native popup escape presses its button again when the popup is still open', () => {
  pointers.install();
  const { document, button, timers, escape } = scene();
  const fired = document.key('Escape');
  assert.equal(fired.prevented, true);
  assert.deepEqual(button.received, []);
  assert.equal(timers.pending.size, 1);
  timers.fire();
  assert.deepEqual(button.received, [...SEQUENCE]);
  escape.stop();
  pointers.restore();
});

test('native popup escape does not press the button while the popup is leaving', () => {
  pointers.install();
  const { document, popup, button, timers, escape } = scene();
  document.key('Escape');
  popup.classList.add('button-popup-exit');
  popup.classList.add('button-popup-exit-active');
  timers.fire();
  assert.deepEqual(button.received, []);
  escape.stop();
  pointers.restore();
});

test('native popup escape leaves a popup that closed before the key finished', () => {
  pointers.install();
  const { document, button, timers, escape } = scene();
  document.key('Escape');
  delete document.elements[POPUP];
  timers.fire();
  assert.deepEqual(button.received, []);
  escape.stop();
  pointers.restore();
});

test('native popup escape ignores other keys and a popup that is not open', () => {
  const { document, timers, escape } = scene();
  document.key('Enter');
  assert.equal(timers.pending.size, 0);
  delete document.elements[POPUP];
  document.key('Escape');
  assert.equal(timers.pending.size, 0);
  escape.stop();
});

test('native popup escape stops listening and drops a close still waiting', () => {
  const { document, button, timers, escape } = scene();
  document.key('Escape');
  escape.stop();
  assert.equal(timers.pending.size, 0);
  assert.equal(document.count(), 0);
  document.key('Escape');
  assert.equal(timers.pending.size, 0);
  assert.deepEqual(button.received, []);
});
