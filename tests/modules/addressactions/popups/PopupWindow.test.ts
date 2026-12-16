import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  POPUP_ATTRIBUTE,
  POPUP_FLIP_ATTRIBUTE,
  POPUP_SIDE_ATTRIBUTE,
  POPUP_STATE_ATTRIBUTE,
  POPUP_TALL_ATTRIBUTE,
  PopupWindow,
} from '../../../../src/modules/addressactions/popups/PopupWindow.js';
import { ExtensionSettingsPopupWindow } from '../../../../src/modules/addressactions/popups/ExtensionSettingsPopupWindow.js';
import { SiteSettingsPopupWindow } from '../../../../src/modules/addressactions/popups/SiteSettingsPopupWindow.js';
import { ManualTimers } from '../../copyurl/fakes.js';
import { FakeWindow, PLACED_PROPERTY, PopupElement, PopupScene } from './fakes.js';

function opened(kind: 'site' | 'extension' = 'site'): { scene: PopupScene; window: FakeWindow; node: PopupElement } {
  const scene = new PopupScene();
  const window = scene.window(kind);
  window.open(scene.anchorHandle());
  const node = scene.show();
  return { scene, window, node };
}

test('popup window is abstract and both concrete windows extend it', () => {
  const scene = new PopupScene();
  assert.ok(scene.window() instanceof PopupWindow);
  const concrete = [SiteSettingsPopupWindow, ExtensionSettingsPopupWindow];
  const members = ['reveal', 'find', 'createPlacer', 'dismiss'];
  members.forEach((name) => assert.equal(Object.hasOwn(PopupWindow.prototype, name), false));
  concrete.forEach((type) => {
    assert.ok(Object.create(type.prototype) instanceof PopupWindow);
    members.forEach((name) => assert.equal(typeof Reflect.get(type.prototype, name), 'function'));
    assert.equal(typeof Object.getOwnPropertyDescriptor(type.prototype, 'kind')?.get, 'function');
  });
});

test('popup window places again on resize in one frame', () => {
  const { scene, window, node } = opened();
  const placer = window.placer;
  scene.frames.flush();
  assert.equal(placer?.places, 1);
  scene.document.defaultView.fire('resize');
  scene.resizes.fire();
  scene.attributes.change();
  assert.equal(scene.frames.pending, 1);
  assert.equal(placer?.places, 1);
  scene.frames.flush();
  assert.equal(placer?.places, 2);
  assert.equal(node.properties.get(PLACED_PROPERTY), '1px 2px');
});

test('popup window places again when any container scrolls', () => {
  for (const kind of ['site', 'extension'] as const) {
    const scene = new PopupScene();
    const added: unknown[] = [];
    const removed: unknown[] = [];
    const add = scene.document.addEventListener.bind(scene.document);
    const remove = scene.document.removeEventListener.bind(scene.document);
    scene.document.addEventListener = (type: string, listener: (event: Event) => void, options?: unknown): void => {
      added.push(type === 'scroll' ? options : undefined);
      add(type, listener);
    };
    scene.document.removeEventListener = (type: string, listener: (event: Event) => void, options?: unknown): void => {
      removed.push(type === 'scroll' ? options : undefined);
      remove(type, listener);
    };
    const window = scene.window(kind);
    window.open(scene.anchorHandle());
    scene.show();
    scene.frames.flush();
    const placer = window.placer;
    assert.equal(placer?.places, 1);
    assert.deepEqual(
      added.filter((options) => options !== undefined),
      [{ capture: true, passive: true }],
    );
    assert.equal(scene.document.listeners.get('scroll')?.size, 1);
    const scroll = [...(scene.document.listeners.get('scroll') ?? [])];
    scroll.forEach((listener) => listener({ type: 'scroll' } as Event));
    scroll.forEach((listener) => listener({ type: 'scroll' } as Event));
    assert.equal(scene.frames.pending, 1);
    scene.frames.flush();
    assert.equal(placer?.places, 2);
    window.close();
    assert.equal(scene.document.listeners.get('scroll')?.size, 0);
    assert.deepEqual(
      removed.filter((options) => options !== undefined),
      [{ capture: true, passive: true }],
    );
    assert.equal(scene.frames.pending, 0);
  }
});

test('popup window close leaves nothing behind', () => {
  const { scene, window, node } = opened();
  scene.frames.flush();
  assert.equal(node.getAttribute(POPUP_ATTRIBUTE), 'site');
  assert.equal(node.getAttribute(POPUP_STATE_ATTRIBUTE), 'open');
  scene.document.defaultView.fire('resize');
  window.close();
  assert.equal(window.dismissed, 1);
  assert.equal(window.placer?.releases, 1);
  assert.deepEqual([...node.attributes.keys()], []);
  assert.deepEqual([...node.properties.keys()], []);
  assert.equal(scene.listeners(), 0);
  assert.equal(scene.frames.pending, 0);
  window.close();
  assert.equal(window.dismissed, 1);
});

test('popup window closes on outside press, second click and a second window', () => {
  const { scene, window, node } = opened();
  scene.document.press(node);
  assert.equal(window.isOpen(), true);
  scene.document.press(scene.anchor);
  assert.equal(window.isOpen(), true);
  scene.document.press(new PopupElement());
  assert.equal(window.isOpen(), false);

  window.toggle(scene.anchorHandle());
  assert.equal(window.isOpen(), true);
  window.toggle(scene.anchorHandle());
  assert.equal(window.isOpen(), false);

  const other = scene.window('extension');
  window.open(scene.anchorHandle());
  other.open(scene.anchorHandle());
  assert.equal(window.isOpen(), false);
  assert.equal(other.isOpen(), true);
});

test('popup window ignores the synthetic presses of its own native click', () => {
  const { scene, window } = opened();
  scene.document.press(new PopupElement(), false);
  assert.equal(window.isOpen(), true);
  assert.equal(window.dismissed, 0);
  scene.document.press(new PopupElement());
  assert.equal(window.isOpen(), false);
});

test('popup window failure logs and falls back to the native popup', () => {
  const scene = new PopupScene();
  const revealing = scene.window();
  revealing.throwOnReveal = true;
  revealing.open(scene.anchorHandle());
  assert.equal(revealing.isOpen(), false);
  assert.equal(revealing.dismissed, 0);

  const creating = scene.window();
  creating.throwOnCreate = true;
  creating.open(scene.anchorHandle());
  const node = scene.show();
  assert.equal(creating.isOpen(), false);
  assert.equal(node.hasAttribute(POPUP_ATTRIBUTE), false);

  const placing = scene.window();
  placing.open(scene.anchorHandle());
  scene.show();
  Object.assign(placing.placer ?? {}, { throwOnPlace: true });
  scene.document.defaultView.fire('resize');
  scene.frames.flush();
  assert.equal(placing.isOpen(), false);
  assert.equal(placing.dismissed, 0);
  assert.equal(scene.logger.errors.length, 3);
  assert.equal(scene.listeners(), 0);
});

test('popup window closes when Vivaldi removes the native popup', () => {
  const { scene, window } = opened();
  scene.hide();
  assert.equal(window.isOpen(), false);
  assert.equal(window.dismissed, 0);
  assert.equal(scene.listeners(), 0);
});

test('popup window marks a flip above and clears it when the placement no longer flips', () => {
  const { scene, window, node } = opened();
  assert.equal(node.hasAttribute(POPUP_FLIP_ATTRIBUTE), false);
  assert.ok(window.placer);
  window.placer.report = { flipped: true, tall: false };
  scene.document.defaultView.fire('resize');
  scene.frames.flush();
  assert.equal(node.hasAttribute(POPUP_FLIP_ATTRIBUTE), true);
  window.placer.report = { flipped: false, tall: false };
  scene.document.defaultView.fire('resize');
  scene.frames.flush();
  assert.equal(node.hasAttribute(POPUP_FLIP_ATTRIBUTE), false);
  window.placer.report = { flipped: true, tall: false };
  scene.document.defaultView.fire('resize');
  scene.frames.flush();
  window.close();
  assert.equal(node.hasAttribute(POPUP_FLIP_ATTRIBUTE), false);
});

test('popup window marks the end side for a sidebar on the right', () => {
  const scene = new PopupScene();
  scene.side = 'end';
  const window = scene.window();
  window.open(scene.anchorHandle());
  const node = scene.show();
  assert.equal(node.getAttribute(POPUP_SIDE_ATTRIBUTE), 'end');
  window.close();
  assert.equal(node.hasAttribute(POPUP_SIDE_ATTRIBUTE), false);
  const left = opened();
  assert.equal(left.node.hasAttribute(POPUP_SIDE_ATTRIBUTE), false);
});

test('popup window marks a popup taller than the window', () => {
  const { scene, window, node } = opened();
  assert.equal(node.hasAttribute(POPUP_TALL_ATTRIBUTE), false);
  assert.ok(window.placer);
  window.placer.report = { flipped: false, tall: true };
  scene.document.defaultView.fire('resize');
  scene.frames.flush();
  assert.equal(node.hasAttribute(POPUP_TALL_ATTRIBUTE), true);
  window.close();
  assert.equal(node.hasAttribute(POPUP_TALL_ATTRIBUTE), false);
});

function focusable(kind: 'site' | 'extension'): { scene: PopupScene; window: FakeWindow; node: PopupElement; timers: ManualTimers } {
  const scene = new PopupScene();
  const timers = new ManualTimers();
  const window = new FakeWindow({ ...scene.dependencies(), timers }, scene, kind);
  window.open(scene.anchorHandle());
  const node = scene.show();
  return { scene, window, node, timers };
}

function focus(scene: PopupScene, element: PopupElement | null): void {
  Object.assign(scene.document, { activeElement: element });
}

test('popup window closes when the page takes the focus', () => {
  for (const kind of ['site', 'extension'] as const) {
    const { scene, window, timers } = focusable(kind);
    assert.equal(scene.document.defaultView.count('blur'), 1);
    focus(scene, new PopupElement('WEBVIEW'));
    scene.document.defaultView.fire('blur');
    assert.equal(window.isOpen(), true);
    assert.deepEqual([...timers.pending.values()].map((timer) => timer.delayMs), [0]);
    timers.fire();
    assert.equal(window.isOpen(), false);
    assert.equal(window.dismissed, 1);
    assert.equal(scene.document.defaultView.count('blur'), 0);
    assert.equal(timers.pending.size, 0);
    assert.equal(scene.listeners(), 0);

    const early = focusable(kind);
    focus(early.scene, new PopupElement('WEBVIEW'));
    early.scene.document.defaultView.fire('blur');
    early.window.close();
    assert.equal(early.timers.pending.size, 0);
    assert.equal(early.scene.document.defaultView.count('blur'), 0);
    early.scene.document.defaultView.fire('blur');
    assert.equal(early.timers.pending.size, 0);
    assert.equal(early.window.dismissed, 1);
  }
});

test('a page focus before the native popup appears does not close the window', () => {
  for (const kind of ['site', 'extension'] as const) {
    const scene = new PopupScene();
    const timers = new ManualTimers();
    const window = new FakeWindow({ ...scene.dependencies(), timers }, scene, kind);
    window.open(scene.anchorHandle());
    focus(scene, new PopupElement('WEBVIEW'));
    scene.document.defaultView.fire('blur');
    timers.fire();
    assert.equal(window.isOpen(), true);
    assert.equal(window.dismissed, 0);
    scene.show();
    focus(scene, new PopupElement('WEBVIEW'));
    scene.document.defaultView.fire('blur');
    timers.fire();
    assert.equal(window.isOpen(), false);
    assert.equal(window.dismissed, 1);
  }
});

test('popup window stays open on a blur that does not give the focus to the page', () => {
  for (const kind of ['site', 'extension'] as const) {
    const { scene, window, node, timers } = focusable(kind);
    const inner = new PopupElement('WEBVIEW');
    node.append(inner);
    const anchored = new PopupElement('WEBVIEW');
    scene.anchor.append(anchored);
    const targets = [node, inner, anchored, scene.anchor, new PopupElement('BUTTON'), new PopupElement('BODY'), null];
    targets.forEach((target) => {
      focus(scene, target);
      scene.document.defaultView.fire('blur');
      timers.fire();
      assert.equal(window.isOpen(), true);
    });
    assert.equal(window.dismissed, 0);
    assert.equal(timers.pending.size, 0);
    window.close();
    assert.equal(scene.document.defaultView.count('blur'), 0);
  }
});

function pressedAndRemoved(): { scene: PopupScene; window: FakeWindow; timers: ManualTimers } {
  const { scene, window, timers } = focusable('site');
  scene.document.press(scene.anchor);
  scene.hide();
  assert.equal(window.isOpen(), false);
  return { scene, window, timers };
}

test('popup window stays closed on the click of the press that closed it', () => {
  const { scene, window, timers } = pressedAndRemoved();
  scene.document.fire('pointerup', { isTrusted: false });
  scene.document.fire('keydown', { isTrusted: false });
  scene.document.press(new PopupElement(), false);
  assert.equal(timers.pending.size, 0);
  scene.document.fire('pointerup', { isTrusted: true });
  assert.deepEqual([...timers.pending.values()].map((timer) => timer.delayMs), [0]);
  window.toggle(scene.anchorHandle());
  assert.equal(window.isOpen(), false);
  assert.equal(window.revealed.length, 1);
  assert.equal(window.dismissed, 0);
  assert.equal(timers.pending.size, 0);
  assert.equal(scene.listeners(), 0);
  window.toggle(scene.anchorHandle());
  assert.equal(window.isOpen(), true);
  assert.equal(window.revealed.length, 2);

  scene.show();
  scene.document.press(scene.anchor);
  scene.document.fire('pointerup', { isTrusted: true });
  window.toggle(scene.anchorHandle());
  assert.equal(window.isOpen(), false);
  assert.equal(window.dismissed, 1);
  assert.equal(scene.listeners(), 0);
});

test('popup window opens on a later activation after a press with no click', () => {
  const endings: Array<(scene: PopupScene, timers: ManualTimers) => void> = [
    (scene, timers): void => {
      scene.document.fire('pointerup', { isTrusted: true });
      timers.fire();
    },
    (scene, timers): void => {
      scene.document.fire('pointercancel', { isTrusted: true });
      timers.fire();
    },
    (scene): void => scene.document.fire('keydown', { isTrusted: true }),
    (scene): void => scene.document.press(new PopupElement()),
  ];
  endings.forEach((end) => {
    const { scene, window, timers } = pressedAndRemoved();
    end(scene, timers);
    assert.equal(scene.listeners(), 0);
    assert.equal(timers.pending.size, 0);
    window.toggle(scene.anchorHandle());
    assert.equal(window.isOpen(), true);
    assert.equal(window.revealed.length, 2);
  });

  const stopped = pressedAndRemoved();
  stopped.scene.document.fire('pointerup', { isTrusted: true });
  stopped.window.stop();
  assert.equal(stopped.scene.listeners(), 0);
  assert.equal(stopped.timers.pending.size, 0);
});
