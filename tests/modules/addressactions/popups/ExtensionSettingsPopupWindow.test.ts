import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ExtensionSettingsPopupWindow } from '../../../../src/modules/addressactions/popups/ExtensionSettingsPopupWindow.js';
import { POPUP_ATTRIBUTE } from '../../../../src/modules/addressactions/popups/PopupWindow.js';
import type { PopupWindowDependencies } from '../../../../src/modules/addressactions/popups/PopupWindow.js';
import { AddressElement, PointerFakes, SEQUENCE } from '../fakes.js';
import { POPUP_WAIT_MS } from '../../../../src/modules/addressactions/popups/PopupGiveUp.js';
import type { Timers } from '../../../../src/core/support/Timers.js';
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

function built(extra: Partial<PopupWindowDependencies> = {}): { scene: PopupScene; window: ExtensionSettingsPopupWindow; button: Box; popup: Box; tabStrip: Box; anchor: Box } {
  const scene = new PopupScene();
  const button = new Box('button');
  const tabStrip = new Box('div');
  const popup = new Box('div');
  popup.rect = rect(1054, 47, 380, 300);
  const anchor = new Box('button');
  anchor.rect = rect(100, 40, 24, 24);
  Object.assign(scene.document, { documentElement: { clientWidth: 1440, clientHeight: 800 } });
  const shown = { present: false };
  const window = new ExtensionSettingsPopupWindow({ ...scene.dependencies(), ...extra }, {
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

class ManualTimers implements Timers {
  public pending = new Map<number, { run: () => void; delayMs: number }>();
  #next = 1;

  public set(run: () => void, delayMs: number): number {
    this.pending.set(this.#next, { run, delayMs });
    return this.#next++;
  }

  public clear(handle: unknown): void {
    this.pending.delete(handle as number);
  }

  public fire(): void {
    const [first] = [...this.pending.entries()];
    if (first !== undefined) {
      this.pending.delete(first[0]);
      first[1].run();
    }
  }
}

test('popup window closes and notifies when no popup appears within 5 seconds', () => {
  pointers.install();
  const timers = new ManualTimers();
  const shown: Array<[string, string | undefined]> = [];
  const notices = { show: (text: string, kind?: string): void => void shown.push([text, kind]) };
  const missing = built({ timers, notices });
  Object.assign(missing.button, { dispatchEvent: (): boolean => true });
  missing.window.open(missing.anchor as unknown as HTMLElement);
  assert.deepEqual([...timers.pending.values()].map((timer) => timer.delayMs), [POPUP_WAIT_MS]);
  assert.equal(missing.window.isOpen(), true);
  timers.fire();
  assert.equal(missing.window.isOpen(), false);
  assert.deepEqual(shown, [['This extension has no popup', 'neutral']]);
  assert.equal(missing.scene.listeners(), 0);
  assert.equal(missing.scene.document.body.children.length, 0);
  const found = built({ timers, notices });
  found.window.open(found.anchor as unknown as HTMLElement);
  assert.equal(timers.pending.size, 0);
  assert.equal(shown.length, 1);
  pointers.restore();
});
