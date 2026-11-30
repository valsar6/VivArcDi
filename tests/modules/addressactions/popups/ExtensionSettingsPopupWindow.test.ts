import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ExtensionSettingsPopupWindow } from '../../../../src/modules/addressactions/popups/ExtensionSettingsPopupWindow.js';
import { POPUP_ATTRIBUTE } from '../../../../src/modules/addressactions/popups/PopupWindow.js';
import { AddressElement, PointerFakes, SEQUENCE } from '../fakes.js';
import { PopupScene } from './fakes.js';

const pointers = new PointerFakes();

class Box extends AddressElement {
  public rect = { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
  public writes: string[] = [];
  public override style = {
    setProperty: (name: string, value: string): Map<string, string> => {
      this.writes.push(name);
      return this.properties.set(name, value);
    },
    removeProperty: (name: string): boolean => {
      this.writes.push(name);
      return this.properties.delete(name);
    },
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

function built(): { scene: PopupScene; window: ExtensionSettingsPopupWindow; button: Box; popup: Box; tabStrip: Box; anchor: Box } {
  const scene = new PopupScene();
  const button = new Box('button');
  const tabStrip = new Box('div');
  const popup = new Box('div');
  popup.rect = rect(1054, 47, 380, 300);
  const anchor = new Box('button');
  anchor.rect = rect(100, 40, 24, 24);
  Object.assign(scene.document, { documentElement: { clientWidth: 1440, clientHeight: 800 } });
  const shown = { present: false };
  const window = new ExtensionSettingsPopupWindow(scene.dependencies(), {
    button: (): HTMLElement => button as unknown as HTMLElement,
    popup: (): HTMLElement | null => (shown.present ? (popup as unknown as HTMLElement) : null),
    tabStrip: (): HTMLElement => tabStrip as unknown as HTMLElement,
  });
  Object.assign(button, {
    dispatchEvent: (event: Event): boolean => {
      button.received.push(event.type);
      shown.present = event.type === 'click' ? true : shown.present;
      return true;
    },
  });
  Object.assign(tabStrip, {
    dispatchEvent: (event: Event): boolean => {
      tabStrip.received.push(event.type);
      shown.present = event.type === 'click' ? false : shown.present;
      return true;
    },
  });
  new Box('div').append(popup);
  return { scene, window, button, popup, tabStrip, anchor };
}

test('extension popup window writes only translate and not left or top', () => {
  pointers.install();
  const { scene, window, button, popup, anchor } = built();
  window.open(anchor as unknown as HTMLElement);
  assert.deepEqual(button.received, SEQUENCE);
  scene.roots.change();
  assert.equal(popup.getAttribute(POPUP_ATTRIBUTE), 'extension');
  assert.deepEqual([...new Set(popup.writes)], ['translate']);
  assert.equal(popup.properties.get('translate'), '-954px 21px');
  window.close();
  assert.deepEqual([...new Set(popup.writes)], ['translate']);
  assert.deepEqual([...popup.properties.keys()], []);
  assert.deepEqual([...popup.attributes.keys()], []);
  assert.equal(scene.listeners(), 0);
  pointers.restore();
});

test('extension popup window closes by a synthetic outside press on request', () => {
  pointers.install();
  const { scene, window, button, tabStrip, anchor } = built();
  window.open(anchor as unknown as HTMLElement);
  scene.roots.change();
  assert.deepEqual(tabStrip.received, []);
  window.close();
  assert.deepEqual(tabStrip.received, SEQUENCE);
  assert.deepEqual(button.received, SEQUENCE);
  assert.equal(window.isOpen(), false);
  window.close();
  assert.deepEqual(tabStrip.received, SEQUENCE);
  pointers.restore();
});
