import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FLOATING_ATTRIBUTE } from '../../../src/modules/addressactions/FloatingPopup.js';
import { BOOKMARK_PLACE, BOOKMARK_WRAPPER, FloatingNode, FloatingScene, POPUP_PROPERTY, SITE_PLACE, VIEWPORT } from './fakes.js';
import type { FloatingInit } from './fakes.js';

const VALUE = (name: string, scene: FloatingScene): string | undefined => scene.popup.properties.get(`${POPUP_PROPERTY}${name}`);
const SIGNAL = ['remove-attr', 'popup-rect:native', 'set-attr'];

function engaged(init: FloatingInit = {}): FloatingScene {
  const scene = new FloatingScene(init);
  scene.started();
  scene.open();
  scene.frames.flush();
  return scene;
}

function scrolled(scene: FloatingScene): void {
  scene.column.dispatch('scroll');
  scene.frames.flush();
}

function leftOver(scene: FloatingScene): object {
  return { attribute: scene.popup.hasAttribute(FLOATING_ATTRIBUTE), properties: scene.popup.floatingProperties(), listeners: scene.listeners(), frame: scene.frames.pending };
}

const NOTHING = { attribute: false, properties: [], listeners: 0, frame: 0 };

test('floating popup pins the popup with the coordinates of its native rect', () => {
  const scene = new FloatingScene();
  scene.started();
  const native = scene.popup.nativeBox();
  assert.deepEqual(native, { left: 925, top: 120, width: 330, height: 347 });
  scene.open();
  assert.equal(scene.popup.hasAttribute(FLOATING_ATTRIBUTE), true);
  assert.equal(VALUE('top', scene), '120px');
  assert.equal(VALUE('left', scene), '925px');
  assert.equal(VALUE('width', scene), '330px');
  scene.frames.flush();
  assert.deepEqual(scene.popup.pinned(), native);
});

test('floating popup measures the offset once with the column at scrollLeft zero', () => {
  const scene = new FloatingScene();
  scene.started();
  scene.column.jump(86);
  scene.open();
  const firstRead = scene.calls.findIndex((call) => call.endsWith('-rect'));
  assert.equal(scene.calls.indexOf('scrollLeft=0') >= 0 && scene.calls.indexOf('scrollLeft=0') < firstRead, true, scene.calls.join());
  assert.equal(scene.count('popup-rect:native'), 1);
  scene.frames.flush();
  scrolled(scene);
  scene.view.fire('resize');
  scene.frames.flush();
  assert.equal(scene.count('popup-rect:native'), 1);
  assert.equal(scene.popup.pinned().left, 925);
  scene.column.jump(86);
  scrolled(scene);
  assert.equal(scene.column.scrollLeft, 0);
  assert.deepEqual(scene.popup.pinned(), scene.popup.nativeBox());
});

test('floating popup follows its wrapper when the column scrolls', () => {
  const scene = engaged();
  scene.wrapper.move(0, -5);
  scrolled(scene);
  assert.equal(scene.popup.pinned().top, 115);
  assert.equal(scene.popup.pinned().left, 925);
  scene.wrapper.move(0, -5);
  scene.view.fire('resize');
  scene.frames.flush();
  assert.equal(scene.popup.pinned().top, 110);
  scene.wrapper.move(0, -5);
  scene.resizes.fire();
  scene.frames.flush();
  assert.equal(scene.popup.pinned().top, 105);
  const reads = scene.count('wrapper-rect');
  scene.wrapper.move(0, -5);
  scene.column.dispatch('scroll');
  scene.view.fire('resize');
  scene.resizes.fire();
  assert.equal(scene.frames.pending, 1);
  scene.frames.flush();
  assert.equal(scene.count('wrapper-rect') - reads, 1);
  assert.equal(scene.popup.pinned().top, 100);
  assert.equal(scene.popup.pinned().left, 925);
});

test('floating popup measures again only when the position class or the width change', () => {
  const scene = engaged();
  const changed = (): string[] => {
    const before = scene.calls.length;
    scene.attributes.change();
    scene.frames.flush();
    return scene.calls.slice(before).filter((call) => SIGNAL.includes(call));
  };
  scene.popup.className = 'button-popup button-popup-right';
  scene.popup.place = { ...SITE_PLACE, dx: -330 };
  assert.deepEqual(changed(), SIGNAL);
  assert.deepEqual(scene.popup.pinned(), scene.popup.nativeBox());
  scene.popup.style.setProperty('--popupWidth', '400px');
  scene.popup.place = { ...SITE_PLACE, dx: -330, width: 400 };
  assert.deepEqual(changed(), SIGNAL);
  assert.equal(VALUE('width', scene), '400px');
  scene.popup.style.setProperty('--popupMaxHeight', '500px');
  assert.deepEqual(changed(), []);
  assert.deepEqual(changed(), []);
});

function keepsOffset(init: FloatingInit): void {
  const scene = new FloatingScene(init);
  scene.started();
  const native = scene.popup.nativeBox();
  scene.open();
  scene.frames.flush();
  assert.deepEqual(scene.popup.pinned(), native);
  scene.wrapper.move(5, 5);
  scrolled(scene);
  assert.deepEqual(scene.popup.pinned(), { ...native, left: native.left + 5, top: native.top + 5 });
}

test('floating popup keeps the offset of the site button and of the bookmark button', () => {
  keepsOffset({});
  keepsOffset({ wrapper: BOOKMARK_WRAPPER, place: BOOKMARK_PLACE, className: 'button-popup button-popup-left' });
});

test('floating popup stays inside the viewport', () => {
  const moved = (dx: number, dy: number): FloatingScene => {
    const scene = engaged();
    scene.wrapper.move(dx, dy);
    scrolled(scene);
    return scene;
  };
  assert.equal(moved(600, 0).popup.pinned().left, VIEWPORT.width - SITE_PLACE.width);
  assert.equal(moved(-1300, 0).popup.pinned().left, 0);
  assert.equal(moved(0, -200).popup.pinned().top, 0);
  assert.equal(moved(0, 600).popup.pinned().top, VIEWPORT.height - SITE_PLACE.height);
  const tall = engaged({ place: { ...SITE_PLACE, height: 900 } });
  assert.equal(tall.popup.pinned().top, 0);
  assert.equal(tall.popup.pinned().width, SITE_PLACE.width);
});

test('floating popup leaves nothing behind when the popup goes or the module stops', () => {
  const closed = engaged();
  closed.column.dispatch('scroll');
  assert.equal(closed.frames.pending, 1);
  closed.close();
  assert.deepEqual(leftOver(closed), NOTHING);
  const second = new FloatingNode(closed.wrapper, SITE_PLACE, closed.calls, 'button-popup button-popup-center');
  closed.open(second);
  assert.equal(second.hasAttribute(FLOATING_ATTRIBUTE), true);
  assert.deepEqual(second.pinned(), second.nativeBox());
  const removed = engaged();
  removed.popup.remove();
  removed.close();
  assert.equal(removed.listeners(), 0);
  assert.equal(removed.frames.pending, 0);
  const stopped = new FloatingScene();
  const floating = stopped.started();
  stopped.open();
  stopped.column.dispatch('scroll');
  floating.stop();
  assert.deepEqual(leftOver(stopped), NOTHING);
  assert.equal(stopped.roots.active, 0);
  floating.stop();
  assert.deepEqual(leftOver(stopped), NOTHING);
});

test('floating popup does nothing without a popup a wrapper or a column', () => {
  const idle = (scene: FloatingScene): void => {
    scene.frames.flush();
    assert.deepEqual(leftOver(scene), NOTHING);
    assert.equal(scene.frames.requested, 0);
  };
  const empty = new FloatingScene();
  empty.started();
  empty.roots.change();
  idle(empty);
  empty.open();
  assert.equal(empty.popup.hasAttribute(FLOATING_ATTRIBUTE), true);
  const orphan = new FloatingScene();
  orphan.started();
  orphan.popup.remove();
  orphan.open();
  idle(orphan);
  orphan.wrapper.append(orphan.popup);
  orphan.roots.change();
  assert.equal(orphan.popup.hasAttribute(FLOATING_ATTRIBUTE), true);
  const columnless = new FloatingScene();
  columnless.started();
  columnless.columnAvailable = false;
  columnless.open();
  idle(columnless);
  columnless.columnAvailable = true;
  columnless.roots.change();
  assert.equal(columnless.popup.hasAttribute(FLOATING_ATTRIBUTE), true);
});

function countTimers(run: () => void): number {
  const saved = [globalThis.setTimeout, globalThis.setInterval];
  let started = 0;
  const count = ((): number => (started += 1)) as unknown as typeof setTimeout;
  Object.assign(globalThis, { setTimeout: count, setInterval: count });
  try {
    run();
  } finally {
    Object.assign(globalThis, { setTimeout: saved[0], setInterval: saved[1] });
  }
  return started;
}

test('floating popup asks for no frame while nothing changes', () => {
  const timers = countTimers(() => {
    const scene = new FloatingScene();
    scene.started();
    scene.roots.change();
    assert.equal(scene.frames.requested, 0);
    scene.open();
    assert.equal(scene.popup.hasAttribute(FLOATING_ATTRIBUTE), true);
    scene.frames.flush();
    const requested = scene.frames.requested;
    scene.frames.flush();
    scene.roots.change();
    scene.frames.flush();
    assert.equal(scene.frames.requested, requested);
    assert.equal(scene.frames.pending, 0);
  });
  assert.equal(timers, 0);
});

test('floating popup ignores a popup that is leaving', () => {
  const scene = engaged();
  const before = scene.popup.pinned();
  const reads = scene.count('popup-rect:native');
  scene.popup.className += ' button-popup-exit button-popup-exit-active';
  scene.wrapper.move(0, -5);
  scrolled(scene);
  assert.deepEqual(scene.popup.pinned(), before);
  assert.equal(scene.count('popup-rect:native'), reads);
  assert.equal(scene.popup.hasAttribute(FLOATING_ATTRIBUTE), true);
});

const BOOKMARK_INIT: FloatingInit = { wrapper: BOOKMARK_WRAPPER, place: BOOKMARK_PLACE, className: 'button-popup button-popup-left' };

test('floating popup reads the bookmark popup again when its enter ends', () => {
  const scene = new FloatingScene(BOOKMARK_INIT);
  scene.started();
  scene.open();
  scene.frames.flush();
  const during = scene.popup.pinned();
  scene.popup.place = { ...BOOKMARK_PLACE, dy: BOOKMARK_PLACE.dy + 4 };
  scene.popup.fire('transitionend', {});
  assert.deepEqual(scene.popup.pinned(), during);
  scene.popup.fire('transitionend');
  assert.equal(scene.popup.pinned().top, scene.popup.nativeBox().top);
  assert.notEqual(scene.popup.pinned().top, during.top);
  const reads = scene.count('popup-rect:native');
  scene.popup.fire('animationend');
  assert.equal(scene.count('popup-rect:native'), reads);
});

test('floating popup does not read a leaving popup again at the end of its enter', () => {
  const scene = engaged();
  const before = scene.popup.pinned();
  const reads = scene.count('popup-rect:native');
  scene.popup.className += ' button-popup-exit button-popup-exit-active';
  scene.popup.place = { ...SITE_PLACE, dy: SITE_PLACE.dy + 4 };
  scene.popup.fire('transitionend');
  assert.deepEqual(scene.popup.pinned(), before);
  assert.equal(scene.count('popup-rect:native'), reads);
});
