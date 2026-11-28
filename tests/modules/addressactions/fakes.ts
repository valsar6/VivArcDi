import type { SubtreeWatcher } from '../../../src/core/dom/KeptElement.js';
import type { Logger } from '../../../src/core/support/Logger.js';
import { CopyDocument } from '../copyurl/fakes.js';
import type { FakeClipboard } from '../copyurl/fakes.js';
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

export const EXTENSION_SELECTOR = '.toolbar-extensions button';
export const EXTENSION_API_MISSING = 'the extension API is missing: the extension shortcut is off';
export const extensionButtonMissing = (id: string): string =>
  `the toolbar button of extension ${id} was not found: the extension shortcut is off`;
export const extensionPopupGone = (id: string): string =>
  `extension ${id} has a popup and its toolbar button is gone: nothing was run`;

export interface ToolbarExtensionShape {
  id: string;
  name: string;
  actionType: string;
  enabled: boolean;
  visible: boolean;
  badgeText: string;
  badgeTooltip: string;
}

export interface ExtensionsShape {
  available(): boolean;
  toolbarExtensions(): Promise<ToolbarExtensionShape[]>;
  iconUrl(id: string, size: number): string;
  execute(id: string, windowId: number): Promise<{ popupUrl?: string }>;
}

export interface ExtensionChoiceSource {
  ExtensionChoice: {
    pick(list: readonly ToolbarExtensionShape[], wantedId: string): ToolbarExtensionShape | null;
  };
}

export interface ExtensionShortcutSource {
  ExtensionShortcutAction: new (
    extension: ToolbarExtensionShape,
    extensions: ExtensionsShape,
    find: (id: string) => HTMLElement | null,
    windowId: () => Promise<number>,
    logger: Logger,
  ) => AddressAction;
}

/**
 * Loads a file of `src/` by its path, so that a test of a class that does not exist yet fails when it runs
 * and the type check of the other files stays green.
 *
 * @param path Path below `src/`, such as `modules/addressactions/ExtensionChoice`.
 * @returns The module, typed by the caller with what the test expects of it.
 */
export async function loadSource<T>(path: string): Promise<T> {
  return (await import(new URL(`../../../src/${path}.js`, import.meta.url).href)) as T;
}

export function toolbarExtension(id: string, overrides: Partial<ToolbarExtensionShape> = {}): ToolbarExtensionShape {
  return {
    id,
    name: `Extension ${id}`,
    actionType: 'browserAction',
    enabled: true,
    visible: true,
    badgeText: '',
    badgeTooltip: '',
    ...overrides,
  };
}

/** A `BrowserExtensions` stand-in: a list, an `available` switch and the calls to `execute`, in order. */
export class FakeExtensions implements ExtensionsShape {
  public works = true;
  public list: ToolbarExtensionShape[];
  public executed: Array<[string, number]> = [];
  public result: { popupUrl?: string } = {};

  constructor(list: ToolbarExtensionShape[] = []) {
    this.list = list;
  }

  public available(): boolean {
    return this.works;
  }

  public async toolbarExtensions(): Promise<ToolbarExtensionShape[]> {
    return this.list;
  }

  public iconUrl(id: string, size: number): string {
    return `chrome://extension-icon/${id}/${size}/0`;
  }

  public async execute(id: string, windowId: number): Promise<{ popupUrl?: string }> {
    this.executed.push([id, windowId]);
    return this.result;
  }
}

/** The native button of an extension in `.toolbar-extensions`: its id is in `dataset.name`. */
export class ExtensionButton extends AddressElement {
  public dataset: Record<string, string>;

  constructor(id: string) {
    super('button');
    this.dataset = { name: id };
  }
}

/** A document whose `.toolbar-extensions button` selector matches the given native buttons. */
export class ExtensionDocument extends CopyDocument {
  public buttons: ExtensionButton[];

  constructor(elements: Record<string, FakeElement>, clipboard: FakeClipboard, buttons: ExtensionButton[]) {
    super(elements, clipboard);
    this.buttons = buttons;
    if (buttons[0] !== undefined) {
      this.elements[EXTENSION_SELECTOR] = buttons[0];
    }
  }

  public querySelectorAll(selector: string): ExtensionButton[] {
    return selector === EXTENSION_SELECTOR ? this.buttons : [];
  }
}
