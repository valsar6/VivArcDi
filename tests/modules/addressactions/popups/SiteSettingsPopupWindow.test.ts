import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FLOATING_ATTRIBUTE } from '../../../../src/modules/addressactions/FloatingPopup.js';
import { SiteSettingsPopupWindow } from '../../../../src/modules/addressactions/popups/SiteSettingsPopupWindow.js';
import { POPUP_ATTRIBUTE, POPUP_FLIP_ATTRIBUTE, POPUP_TALL_ATTRIBUTE } from '../../../../src/modules/addressactions/popups/PopupWindow.js';
import { AddressElement, PointerFakes, SEQUENCE } from '../fakes.js';
import { ManualTimers } from '../../copyurl/fakes.js';
import { PopupScene } from './fakes.js';

const pointers = new PointerFakes();

class Box extends AddressElement {
  public rect = { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
  public override style = {
    setProperty: (name: string, value: string): Map<string, string> => this.properties.set(name, value),
    removeProperty: (name: string): boolean => this.properties.delete(name),
    getPropertyValue: (name: string): string => this.properties.get(name) ?? '',
  };

  public getBoundingClientRect(): typeof this.rect {
    return this.rect;
  }

  public contains(target: unknown): boolean {
    return target === this;
  }
}

function rect(left: number, top: number, width: number, height: number): Box['rect'] {
  return { left, top, right: left + width, bottom: top + height, width, height };
}

function built(
  popupHeight = 300,
  openBefore: Box[] = [],
  lost: { clicks: number; timers?: ManualTimers } = { clicks: 0 },
): { scene: PopupScene; window: SiteSettingsPopupWindow; button: Box; popup: Box; anchor: Box } {
  const scene = new PopupScene();
  const button = new Box('button');
  const popup = new Box('div');
  popup.rect = rect(0, 0, 330, popupHeight);
  new Box('div').append(popup);
  const anchor = new Box('button');
  anchor.rect = rect(100, 40, 24, 24);
  Object.assign(scene.document, { documentElement: { clientWidth: 1000, clientHeight: 800 } });
  const shown = { present: false };
  const window = new SiteSettingsPopupWindow({ ...scene.dependencies(), ...(lost.timers === undefined ? {} : { timers: lost.timers }) }, {
    button: (): HTMLElement => button as unknown as HTMLElement,
    popups: (): HTMLElement[] => [...openBefore, ...(shown.present ? [popup] : [])] as unknown as HTMLElement[],
  });
  Object.assign(button, {
    dispatchEvent: (event: Event): boolean => {
      button.received.push(event.type);
      if (event.type === 'click' && lost.clicks > 0) {
        lost.clicks -= 1;
      } else if (event.type === 'click') {
        shown.present = !shown.present;
      }
      return true;
    },
  });
  return { scene, window, button, popup, anchor };
}

test('site settings window presses the native button and pins the popup under the anchor', () => {
  pointers.install();
  const { scene, window, button, popup, anchor } = built();
  window.open(anchor as unknown as HTMLElement);
  assert.deepEqual(button.received, SEQUENCE);
  scene.roots.change();
  assert.equal(popup.getAttribute(POPUP_ATTRIBUTE), 'site');
  assert.equal(popup.hasAttribute(FLOATING_ATTRIBUTE), true);
  assert.equal(popup.properties.get('--vivarcdi-popup-top'), '68px');
  assert.equal(popup.properties.get('--vivarcdi-popup-left'), '100px');
  assert.equal(popup.properties.get('--vivarcdi-popup-width'), '330px');
  assert.equal(popup.hasAttribute(POPUP_FLIP_ATTRIBUTE), false);
  assert.equal(popup.hasAttribute(POPUP_TALL_ATTRIBUTE), false);
  window.close();
  assert.equal(button.received.length, SEQUENCE.length * 2);
  assert.deepEqual([...popup.properties.keys()], []);
  assert.deepEqual([...popup.attributes.keys()], []);
  assert.equal(scene.listeners(), 0);
  pointers.restore();
});

test('site settings window flips above and marks a popup taller than the window', () => {
  pointers.install();
  const near = built();
  near.anchor.rect = rect(100, 700, 24, 24);
  near.window.open(near.anchor as unknown as HTMLElement);
  near.scene.roots.change();
  assert.equal(near.popup.hasAttribute(POPUP_FLIP_ATTRIBUTE), true);
  assert.equal(near.popup.properties.get('--vivarcdi-popup-top'), '396px');
  near.window.close();
  const tall = built(900);
  tall.window.open(tall.anchor as unknown as HTMLElement);
  tall.scene.roots.change();
  assert.equal(tall.popup.hasAttribute(POPUP_TALL_ATTRIBUTE), true);
  tall.window.close();
  pointers.restore();
});

test('site popup window caps its height to the room below the button', () => {
  pointers.install();
  const below = built();
  below.window.open(below.anchor as unknown as HTMLElement);
  below.scene.roots.change();
  assert.equal(below.popup.properties.get('--vivarcdi-popup-max-height'), '724px');
  below.window.close();
  assert.equal(below.popup.properties.has('--vivarcdi-popup-max-height'), false);
  const above = built();
  above.anchor.rect = rect(100, 700, 24, 24);
  above.window.open(above.anchor as unknown as HTMLElement);
  above.scene.roots.change();
  assert.equal(above.popup.properties.get('--vivarcdi-popup-max-height'), '688px');
  above.window.close();
  const crowded = built();
  crowded.anchor.rect = rect(100, 0, 24, 24);
  Object.assign(crowded.scene.document, { documentElement: { clientWidth: 1000, clientHeight: 100 } });
  crowded.window.open(crowded.anchor as unknown as HTMLElement);
  crowded.scene.roots.change();
  assert.equal(crowded.popup.properties.get('--vivarcdi-popup-max-height'), '120px');
  crowded.window.close();
  pointers.restore();
});

test('site settings window logs and releases when the native button is gone', () => {
  const scene = new PopupScene();
  const window = new SiteSettingsPopupWindow(scene.dependencies(), { button: (): null => null, popups: (): HTMLElement[] => [] });
  window.open(scene.anchorHandle());
  assert.equal(window.isOpen(), false);
  assert.equal(scene.logger.errors.length, 1);
  assert.equal(scene.listeners(), 0);
});

test('site popup window leaves a popup that was open before it', () => {
  pointers.install();
  const old = new Box('div');
  old.rect = rect(0, 0, 200, 100);
  const { scene, window, popup, anchor } = built(300, [old]);
  window.open(anchor as unknown as HTMLElement);
  scene.roots.change();
  assert.equal(popup.getAttribute(POPUP_ATTRIBUTE), 'site');
  assert.equal(popup.properties.get('--vivarcdi-popup-top'), '68px');
  assert.deepEqual([...old.attributes.keys()], []);
  assert.deepEqual([...old.properties.keys()], []);
  window.close();
  const alone = built(300, [old]);
  Object.assign(alone.button, { dispatchEvent: (): boolean => true });
  alone.window.open(alone.anchor as unknown as HTMLElement);
  alone.scene.roots.change();
  assert.deepEqual([...old.attributes.keys()], []);
  assert.deepEqual([...old.properties.keys()], []);
  alone.window.close();
  pointers.restore();
});

test('site settings window presses the native button again when Vivaldi lost the first press', () => {
  pointers.install();
  const timers = new ManualTimers();
  const { scene, window, button, popup, anchor } = built(300, [], { clicks: 1, timers });
  window.open(anchor as unknown as HTMLElement);
  scene.roots.change();
  assert.equal(popup.hasAttribute(POPUP_ATTRIBUTE), false);
  assert.deepEqual([...timers.pending.values()].map((timer) => timer.delayMs), [300]);
  timers.fire();
  scene.roots.change();
  assert.equal(button.received.length, SEQUENCE.length * 2);
  assert.equal(popup.getAttribute(POPUP_ATTRIBUTE), 'site');
  window.close();
  pointers.restore();
});

test('site settings window does not press again once the native popup appeared', () => {
  pointers.install();
  const timers = new ManualTimers();
  const { scene, window, button, popup, anchor } = built(300, [], { clicks: 0, timers });
  window.open(anchor as unknown as HTMLElement);
  scene.roots.change();
  assert.equal(popup.getAttribute(POPUP_ATTRIBUTE), 'site');
  timers.fire();
  assert.equal(button.received.length, SEQUENCE.length);
  window.close();
  pointers.restore();
});

test('site settings window stops waiting for the native popup when it closes', () => {
  pointers.install();
  const timers = new ManualTimers();
  const { window, button, anchor } = built(300, [], { clicks: 1, timers });
  window.open(anchor as unknown as HTMLElement);
  window.close();
  assert.equal(timers.pending.size, 0);
  assert.equal(button.received.length, SEQUENCE.length * 2);
  pointers.restore();
});
