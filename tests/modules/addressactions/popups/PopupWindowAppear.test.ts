import { test } from 'node:test';
import assert from 'node:assert/strict';
import { APPEAR_LIMIT_MS } from '../../../../src/modules/addressactions/popups/AppearGate.js';
import { ManualTimers } from '../../copyurl/fakes.js';
import { FakeWindow, PopupElement, PopupScene } from './fakes.js';

interface Appearing {
  scene: PopupScene;
  window: FakeWindow;
  node: PopupElement;
  timers: ManualTimers;
  clock: { now: number };
}

function appearing(): Appearing {
  const scene = new PopupScene();
  const timers = new ManualTimers();
  const clock = { now: 1000 };
  const window = new FakeWindow({ ...scene.dependencies(), timers, now: (): number => clock.now }, scene);
  window.open(scene.anchorHandle());
  const node = scene.show();
  node.classList.add('button-popup-appear');
  node.classList.add('button-popup-appear-active');
  return { scene, window, node, timers, clock };
}

function finish(scene: PopupScene, node: PopupElement): void {
  node.classList.add('button-popup-appear-done');
  scene.attributes.change();
}

test('a closing asked while the popup appears presses the native button once at the end of the appearing', () => {
  const { scene, window, node } = appearing();
  window.close();
  window.close();
  assert.equal(window.dismissed, 0);
  assert.equal(window.isOpen(), true);
  finish(scene, node);
  assert.equal(window.dismissed, 1);
  assert.equal(window.isOpen(), false);
  finish(scene, node);
  window.close();
  assert.equal(window.dismissed, 1);
});

test('a held closing does not press a popup that has left', () => {
  const removed = appearing();
  removed.window.close();
  removed.scene.hide();
  assert.equal(removed.window.isOpen(), false);
  removed.timers.fire();
  assert.equal(removed.window.dismissed, 0);

  const exiting = appearing();
  exiting.window.close();
  exiting.node.classList.add('button-popup-exit');
  exiting.scene.attributes.change();
  assert.equal(exiting.window.dismissed, 0);
  assert.equal(exiting.window.isOpen(), false);
  exiting.timers.fire();
  assert.equal(exiting.window.dismissed, 0);
});

test('a held closing presses at the limit when the appearing does not end', () => {
  const { window, timers, clock } = appearing();
  clock.now += 100;
  window.close();
  assert.deepEqual([...timers.pending.values()].map((timer) => timer.delayMs), [APPEAR_LIMIT_MS - 100]);
  timers.fire();
  assert.equal(window.dismissed, 1);
  assert.equal(window.isOpen(), false);
});

test('a closing asked on a popup that does not appear is sent at once', () => {
  const scene = new PopupScene();
  const window = scene.window();
  window.open(scene.anchorHandle());
  scene.show();
  window.close();
  assert.equal(window.dismissed, 1);
  const done = appearing();
  done.node.classList.add('button-popup-appear-done');
  done.window.close();
  assert.equal(done.window.dismissed, 1);
});

test('a window stopped while its closing is held presses once and forgets the hold', () => {
  const { scene, window, timers } = appearing();
  window.close();
  window.stop();
  assert.equal(window.dismissed, 1);
  assert.equal(timers.pending.size, 0);
  assert.equal(scene.listeners(), 0);
});

function unfound(): Appearing {
  const scene = new PopupScene();
  const timers = new ManualTimers();
  const clock = { now: 1000 };
  const window = new FakeWindow({ ...scene.dependencies(), timers, now: (): number => clock.now }, scene);
  window.open(scene.anchorHandle());
  return { scene, window, node: new PopupElement(), timers, clock };
}

function appears(scene: PopupScene): PopupElement {
  const node = scene.show();
  node.classList.add('button-popup-appear');
  node.classList.add('button-popup-appear-active');
  return node;
}

test('a closing asked before the popup is found presses once after it appears', () => {
  const { scene, window } = unfound();
  window.close();
  window.close();
  assert.equal(window.dismissed, 0);
  assert.equal(window.isOpen(), true);
  const node = appears(scene);
  assert.equal(window.dismissed, 0);
  finish(scene, node);
  assert.equal(window.dismissed, 1);
  assert.equal(window.isOpen(), false);
});

test('a closing asked before the popup is found does not press when the popup never comes', () => {
  const { window, timers, clock } = unfound();
  clock.now += 100;
  window.close();
  assert.deepEqual([...timers.pending.values()].map((timer) => timer.delayMs), [APPEAR_LIMIT_MS - 100]);
  timers.fire();
  assert.equal(window.dismissed, 0);
  assert.equal(window.isOpen(), false);
});

test('a closing asked before the popup is found presses at once when the popup has already appeared', () => {
  const { scene, window } = unfound();
  window.close();
  const node = scene.show();
  node.classList.add('button-popup-appear');
  node.classList.add('button-popup-appear-done');
  scene.roots.change();
  assert.equal(window.dismissed, 1);
  assert.equal(window.isOpen(), false);
});

test('a closing asked before the popup is found is not held by the stop of the window', () => {
  const { scene, window, timers } = unfound();
  window.close();
  window.stop();
  assert.equal(window.dismissed, 1);
  assert.equal(timers.pending.size, 0);
  assert.equal(scene.listeners(), 0);
});
