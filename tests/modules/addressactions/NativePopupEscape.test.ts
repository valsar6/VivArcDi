import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nativeClick } from '../../../src/modules/addressactions/NativeClick.js';
import { NativePopupEscape } from '../../../src/modules/addressactions/NativePopupEscape.js';
import type { PopupCloser } from '../../../src/modules/addressactions/NativePopupEscape.js';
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

function scene(owned?: () => PopupCloser | null): Scene {
  const popup = new AddressElement('div');
  const button = new AddressElement('button');
  const document = new ModuleDocument({ [POPUP]: popup, [BUTTON]: button }, new FakeClipboard());
  const timers = new ManualTimers();
  const escape = new NativePopupEscape({
    document: document as unknown as Document,
    popup: POPUP,
    button: BUTTON,
    timers,
    ...(owned === undefined ? {} : { owned }),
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

test('native popup escape waits for the appearing animation before pressing its button', () => {
  pointers.install();
  const { document, popup, button, timers, escape } = scene();
  popup.classList.add('button-popup-appear');
  document.key('Escape');
  timers.fire();
  assert.deepEqual(button.received, []);
  assert.equal(timers.pending.size, 1);
  popup.classList.add('button-popup-appear-done');
  timers.fire();
  assert.deepEqual(button.received, [...SEQUENCE]);
  escape.stop();
  pointers.restore();
});

test('native popup escape waits for a running animation before pressing its button', () => {
  pointers.install();
  const { document, popup, button, timers, escape } = scene();
  const animation: { playState: AnimationPlayState } = { playState: 'running' };
  Object.assign(popup, { getAnimations: (): Array<typeof animation> => [animation] });
  document.key('Escape');
  timers.fire();
  assert.deepEqual(button.received, []);
  assert.equal(timers.pending.size, 1);
  animation.playState = 'finished';
  timers.fire();
  assert.deepEqual(button.received, [...SEQUENCE]);
  escape.stop();
  pointers.restore();
});

test('native popup escape presses its button when the running animation never ends', () => {
  pointers.install();
  const { document, popup, button, timers, escape } = scene();
  const animation: { playState: AnimationPlayState } = { playState: 'running' };
  Object.assign(popup, { getAnimations: (): Array<typeof animation> => [animation] });
  document.key('Escape');
  timers.fire();
  for (let round = 0; round < 14; round++) {
    assert.deepEqual(button.received, []);
    timers.fire();
  }
  assert.deepEqual(button.received, []);
  timers.fire();
  assert.deepEqual(button.received, [...SEQUENCE]);
  escape.stop();
  pointers.restore();
});

test('native popup escape presses its button when the appearing animation never ends', () => {
  pointers.install();
  const { document, popup, button, timers, escape } = scene();
  popup.classList.add('button-popup-appear');
  document.key('Escape');
  timers.fire();
  for (let round = 0; round < 14; round++) {
    assert.deepEqual(button.received, []);
    timers.fire();
  }
  assert.deepEqual(button.received, []);
  timers.fire();
  assert.deepEqual(button.received, [...SEQUENCE]);
  escape.stop();
  pointers.restore();
});

test('native popup escape stops waiting when the appearing popup closes', () => {
  pointers.install();
  const { document, popup, button, timers, escape } = scene();
  popup.classList.add('button-popup-appear');
  document.key('Escape');
  timers.fire();
  delete document.elements[POPUP];
  timers.fire();
  assert.equal(timers.pending.size, 0);
  assert.deepEqual(button.received, []);
  escape.stop();
  pointers.restore();
});

test('native popup escape stops waiting for the appearing animation when stopped', () => {
  const { document, popup, button, timers, escape } = scene();
  popup.classList.add('button-popup-appear');
  document.key('Escape');
  timers.fire();
  assert.equal(timers.pending.size, 1);
  escape.stop();
  assert.equal(timers.pending.size, 0);
  assert.equal(document.count(), 0);
  timers.fire();
  assert.deepEqual(button.received, []);
});

class FakeOwner implements PopupCloser {
  public open = true;
  public closes = 0;

  constructor(private readonly button: AddressElement) {}

  public close(): void {
    this.closes += 1;
    if (!this.open) return;
    this.open = false;
    nativeClick(this.button as unknown as HTMLElement);
  }
}

function ownedScene(): Scene & { owner: FakeOwner } {
  const holder: { owner?: FakeOwner } = {};
  const made = scene(() => (holder.owner?.open ? holder.owner : null));
  const owner = new FakeOwner(made.button);
  holder.owner = owner;
  return { ...made, owner };
}

test('escape after a blur on a window-owned site info popup presses the native button once', () => {
  pointers.install();
  const { document, button, timers, escape, owner } = ownedScene();
  document.key('Escape');
  owner.close();
  timers.fire();
  assert.deepEqual(button.received, [...SEQUENCE]);
  escape.stop();
  pointers.restore();
});

test('escape on a window-owned site info popup presses the native button once', () => {
  pointers.install();
  const { document, button, timers, escape, owner } = ownedScene();
  document.key('Escape');
  assert.deepEqual(button.received, []);
  timers.fire();
  assert.equal(owner.closes, 1);
  assert.deepEqual(button.received, [...SEQUENCE]);
  escape.stop();
  pointers.restore();
});

test('escape on a popup no window owns presses the native button once', () => {
  pointers.install();
  const { document, button, timers, escape } = scene(() => null);
  document.key('Escape');
  timers.fire();
  assert.deepEqual(button.received, [...SEQUENCE]);
  escape.stop();
  pointers.restore();
});
