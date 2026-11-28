import type { SubtreeWatcher } from '../../../src/core/dom/KeptElement.js';
import type { AddressAction } from '../../../src/modules/addressactions/AddressAction.js';
import { FakeTabs } from '../favorites/fakes.js';
import type { FakeTab } from '../favorites/fakes.js';
import { FakeElement } from '../peek/fakes.js';

export const GROUP_ATTRIBUTE = 'data-vivarcdi-address-actions';
export const ACTION_ATTRIBUTE = 'data-vivarcdi-address-action';
export const SEQUENCE = ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'];
export const SITE_INFO_MISSING = 'the site info button was not found: the site controls button is off';

/** An element that keeps its last child, moves a child instead of copying it, and records what it receives. */
export class AddressElement extends FakeElement {
  public disabled = false;
  public received: string[] = [];

  public get lastElementChild(): AddressElement | null {
    return (this.children.at(-1) as AddressElement | undefined) ?? null;
  }

  public override append(...nodes: FakeElement[]): void {
    nodes.forEach((node) => node.remove());
    super.append(...nodes);
  }

  public click(): void {
    this.received.push('click');
  }

  public dispatchEvent(event: Event): boolean {
    this.received.push(event.type);
    return true;
  }
}

export class AddressTabs extends FakeTabs {
  public activatedListeners = new Set<(info: chrome.tabs.OnActivatedInfo) => void>();

  constructor(tabs: FakeTab[] = []) {
    super(tabs);
  }

  public onActivated(listener: (info: chrome.tabs.OnActivatedInfo) => void): () => void {
    this.activatedListeners.add(listener);
    return () => this.activatedListeners.delete(listener);
  }

  public activateTab(tabId: number): void {
    this.activatedListeners.forEach((listener) => listener({ tabId, windowId: 1 }));
  }
}

export function watched(): { watch: SubtreeWatcher; change: () => void } {
  const listeners = new Set<() => void>();
  return {
    watch: (_target, onChange) => {
      listeners.add(onChange);
      return () => listeners.delete(onChange);
    },
    change: () => listeners.forEach((listener) => listener()),
  };
}

export function action(id: 'copyLink' | 'siteControls', needsAddress = true): AddressAction & { runs: number } {
  const label = id === 'copyLink' ? 'Copy link' : 'Site controls';
  return {
    id,
    label,
    icon: '<svg></svg>',
    needsAddress,
    runs: 0,
    run(): void {
      this.runs += 1;
    },
  };
}

export function buttonsOf(box: FakeElement): FakeElement[] {
  return box.descendants().filter((element) => element.hasAttribute(ACTION_ATTRIBUTE));
}

export function groupsOf(box: FakeElement): FakeElement[] {
  return box.descendants().filter((element) => element.hasAttribute(GROUP_ATTRIBUTE));
}

export const idsOf = (box: FakeElement): Array<string | null> => buttonsOf(box).map((button) => button.getAttribute(ACTION_ATTRIBUTE));

export const isDisabled = (button: FakeElement): boolean =>
  button.hasAttribute('disabled') || Reflect.get(button, 'disabled') === true;

export class PointerFakes {
  #saved: Array<[string, unknown]> = [];

  public install(): void {
    for (const name of ['PointerEvent', 'MouseEvent']) {
      this.#saved.push([name, Reflect.get(globalThis, name)]);
      Object.assign(globalThis, { [name]: class extends Event {} });
    }
  }

  public restore(): void {
    this.#saved.forEach(([name, value]) => Object.assign(globalThis, { [name]: value }));
    this.#saved = [];
  }
}
