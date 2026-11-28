import type { ModuleContext } from '../../../src/core/boot/Module.js';
import type { SubtreeWatcher } from '../../../src/core/dom/KeptElement.js';
import type { FrameTiming } from '../../../src/core/support/FrameTask.js';
import type { Logger } from '../../../src/core/support/Logger.js';
import { FakeTabs } from '../favorites/fakes.js';
import type { FakeTab } from '../favorites/fakes.js';
import { FakeElement } from '../peek/fakes.js';

export const GROUP_ATTRIBUTE = 'data-vivarcdi-address-actions';
export const ACTION_ATTRIBUTE = 'data-vivarcdi-address-action';
export const SEQUENCE = ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'];
export const SITE_INFO_MISSING = 'the site info button was not found: the site controls button is off';

export interface AddressActionShape {
  readonly id: 'copyLink' | 'siteControls' | 'extensionShortcut';
  readonly label: string;
  readonly icon: string;
  readonly needsAddress: boolean;
  run(): Promise<void> | void;
}

export interface AddressOptionValues {
  copyLink: boolean;
  siteControls: boolean;
  extensionShortcut: boolean;
  extensionId: string;
  toastMs: number;
}

export interface BarDependencies {
  document: Document;
  parent: () => Element | null;
  root: Node;
  actions: readonly AddressActionShape[];
  timing?: FrameTiming;
  watch?: SubtreeWatcher;
}

export interface BarShape {
  start(): void;
  setAddressAvailable(available: boolean): void;
  stop(): void;
}

export interface UrlSource {
  copyActive(): Promise<string>;
}

export interface ToastSink {
  show(text: string): void;
}

export interface ModuleShape {
  start(context: ModuleContext<AddressOptionValues>): Promise<void>;
  stop(): void;
}

export interface BarSource {
  AddressActionBar: new (dependencies: BarDependencies) => BarShape;
}

export interface CopyLinkSource {
  CopyLinkAction: new (copier: UrlSource, toast: ToastSink, logger: Logger) => AddressActionShape;
}

export interface SiteControlsSource {
  SiteControlsAction: new (find: () => HTMLElement | null) => AddressActionShape;
}

export interface ModuleSource {
  AddressActions: new () => ModuleShape;
}

export const DEFAULT_OPTIONS: AddressOptionValues = {
  copyLink: true,
  siteControls: true,
  extensionShortcut: false,
  extensionId: '',
  toastMs: 2000,
};

/**
 * Loads a file of `src/` by its path, so that a test of a class that does not exist yet fails when it runs
 * and the type check of the other files stays green.
 *
 * @param path Path below `src/`, such as `modules/addressactions/AddressActionBar`.
 * @returns The module, typed by the caller with what the test expects of it.
 */
export async function loadSource<T>(path: string): Promise<T> {
  return (await import(new URL(`../../../src/${path}.js`, import.meta.url).href)) as T;
}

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

export function action(id: 'copyLink' | 'siteControls', needsAddress = true): AddressActionShape & { runs: number } {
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
