import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { SubtreeWatcher } from '../../../src/core/dom/KeptElement.js';
import type { Logger } from '../../../src/core/support/Logger.js';
import { CopyDocument } from '../copyurl/fakes.js';
import type { FakeClipboard } from '../copyurl/fakes.js';
import type { AddressAction } from '../../../src/modules/addressactions/AddressAction.js';
import { FakeTabs } from '../favorites/fakes.js';
import type { FakeTab } from '../favorites/fakes.js';
import { FakeElement } from '../peek/fakes.js';
import { NATIVE_PAGE_BUTTON_ATTRIBUTE } from '../../../src/modules/addressactions/NativePageButtons.js';
import { FLOATING_ATTRIBUTE, FloatingPopup } from '../../../src/modules/addressactions/FloatingPopup.js';
import type { FloatingPopupOptions } from '../../../src/modules/addressactions/FloatingPopup.js';

export const GROUP_ATTRIBUTE = 'data-vivarcdi-address-actions';
export const ACTION_ATTRIBUTE = 'data-vivarcdi-address-action';
export const SEQUENCE = ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'];
export const SITE_INFO_MISSING = 'the site info button was not found: the site controls button is off';

/** An element that keeps its last child, moves a child instead of copying it, and records what it receives. */
export class AddressElement extends FakeElement {
  public disabled = false;
  public received: string[] = [];
  public classes = new Set<string>();
  public classList = {
    add: (name: string): Set<string> => this.classes.add(name),
    contains: (name: string): boolean => this.classes.has(name),
  };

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
    this.tabs.forEach((tab, id) => {
      tab.active = id === tabId;
    });
    this.activatedListeners.forEach((listener) => listener({ tabId, windowId: 1 }));
  }
}

export function activeTab(id = 2, url = 'https://active.example/'): FakeTab & { currentWindow: boolean } {
  return { id, active: true, currentWindow: true, url };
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

export function action(
  id: 'copyLink' | 'siteControls' | 'translate',
  needsAddress = id !== 'translate',
): AddressAction & { runs: number } {
  const label = id === 'copyLink' ? 'Copy link' : id === 'translate' ? 'Translate' : 'Site controls';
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

class SentEvent extends Event {
  public readonly key: string | undefined;

  public constructor(type: string, init?: KeyboardEventInit) {
    super(type, init);
    this.key = init?.key;
  }
}

export class PointerFakes {
  #saved: Array<[string, unknown]> = [];

  public install(): void {
    for (const name of ['PointerEvent', 'MouseEvent', 'KeyboardEvent']) {
      this.#saved.push([name, Reflect.get(globalThis, name)]);
      Object.assign(globalThis, { [name]: SentEvent });
    }
  }

  public restore(): void {
    this.#saved.forEach(([name, value]) => Object.assign(globalThis, { [name]: value }));
    this.#saved = [];
  }
}

export const EXTENSION_SELECTOR = '.toolbar-extensions button';
export const EXTENSION_API_MISSING = 'the extension API is missing: the extension shortcut is off';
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
  badgeIcon?: string;
  isOnToolbar?: boolean;
}

export interface ExtensionsShape {
  available(): boolean;
  toolbarExtensions(): Promise<ToolbarExtensionShape[]>;
  execute(id: string, windowId: number): Promise<{ popupUrl?: string }>;
}

export interface ExtensionShortcutSource {
  ExtensionShortcutAction: new (
    extension: ToolbarExtensionShape,
    extensions: ExtensionsShape,
    find: (id: string) => HTMLElement | null,
    windowId: () => Promise<number>,
    logger: Logger,
    window: { toggle(anchor: HTMLElement): void },
  ) => AddressAction;
}

/**
 * Loads a file of `src/` by its path, so that a test of a class that does not exist yet fails when it runs
 * and the type check of the other files stays green.
 *
 * @param path Path below `src/`, such as `modules/addressactions/ExtensionShortcutAction`.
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

/** A document whose `.toolbar-extensions button` and address field items selectors match the given elements. */
export class ExtensionDocument extends CopyDocument {
  public buttons: ExtensionButton[];
  public items: AddressElement[];

  constructor(
    elements: Record<string, FakeElement>,
    clipboard: FakeClipboard,
    buttons: ExtensionButton[],
    items: AddressElement[] = [],
  ) {
    super(elements, clipboard);
    this.buttons = buttons;
    this.items = items;
    if (buttons[0] !== undefined) {
      this.elements[EXTENSION_SELECTOR] = buttons[0];
    }
  }

  public override querySelector(selector: string): FakeElement | null {
    if (selector === `[${NATIVE_PAGE_BUTTON_ATTRIBUTE}]`) {
      return this.items.find((element) => element.hasAttribute(NATIVE_PAGE_BUTTON_ATTRIBUTE)) ?? null;
    }
    return super.querySelector(selector);
  }

  public querySelectorAll(selector: string): FakeElement[] {
    if (selector === EXTENSION_SELECTOR) return this.buttons;
    if (selector === '.address-field-item') return this.items;
    return [];
  }
}

export const POPUP_SELECTOR = '.address-popup';
export const POPUP_PROPERTY = '--vivarcdi-popup-';
export const VIEWPORT = { width: 1440, height: 825 };

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

const rectOf = (box: Box): DOMRect =>
  ({ ...box, x: box.left, y: box.top, right: box.left + box.width, bottom: box.top + box.height, toJSON: (): object => ({}) });

/** The column of the tab list: `scrollLeft` is logged when it is written, and the scroll listeners are counted. */
export class FloatingColumn extends FakeElement {
  #scrollLeft = 0;
  #calls: string[];

  constructor(calls: string[]) {
    super('div');
    this.#calls = calls;
  }

  public get scrollLeft(): number {
    return this.#scrollLeft;
  }

  public set scrollLeft(value: number) {
    this.#scrollLeft = value;
    this.#calls.push(`scrollLeft=${value}`);
  }

  public jump(value: number): void {
    this.#scrollLeft = value;
  }

  public scrollListeners(): number {
    return this.listeners.get('scroll')?.size ?? 0;
  }
}

/** The wrapper of a popup: its left edge moves with the scroll of the column. */
export class FloatingWrapper extends FakeElement {
  public box: Box;
  #column: FloatingColumn;
  #calls: string[];

  constructor(box: Box, column: FloatingColumn, calls: string[]) {
    super('div');
    this.box = box;
    this.#column = column;
    this.#calls = calls;
  }

  public rect(): Box {
    return { ...this.box, left: this.box.left - this.#column.scrollLeft };
  }

  public getBoundingClientRect(): DOMRect {
    this.#calls.push('wrapper-rect');
    return rectOf(this.rect());
  }

  public move(dx: number, dy: number): void {
    this.box = { ...this.box, left: this.box.left + dx, top: this.box.top + dy };
  }
}

export interface PopupPlace {
  dx: number;
  dy: number;
  width: number;
  height: number;
}

/** The popup: placed natively at an offset from its wrapper until the floating attribute pins it. */
export class FloatingNode extends FakeElement {
  public place: PopupPlace;
  public classList = { contains: (name: string): boolean => this.className.split(' ').includes(name) };
  #events = new Map<string, Set<(event: Event) => void>>();
  #wrapper: FloatingWrapper;
  #calls: string[];

  constructor(wrapper: FloatingWrapper, place: PopupPlace, calls: string[], className: string) {
    super('div');
    this.place = place;
    this.#wrapper = wrapper;
    this.#calls = calls;
    this.className = className;
    this.style = {
      ...this.style,
      getPropertyValue: (name: string): string => this.properties.get(name) ?? '',
    } as typeof this.style & { getPropertyValue(name: string): string };
    wrapper.append(this);
  }

  public get parentElement(): FakeElement | null {
    return this.parent;
  }

  public override addEventListener = (type: string, listener: (event: Event) => void): void => {
    this.#events.set(type, (this.#events.get(type) ?? new Set()).add(listener));
  };

  public override removeEventListener = (type: string, listener: (event: Event) => void): void => {
    this.#events.get(type)?.delete(listener);
  };

  public fire(type: string, target: unknown = this): void {
    [...(this.#events.get(type) ?? [])].forEach((listener) => listener({ type, target } as unknown as Event));
  }

  public eventListeners(): number {
    return [...this.#events.values()].reduce((total, set) => total + set.size, 0);
  }

  public getBoundingClientRect(): DOMRect {
    const pinned = this.hasAttribute(FLOATING_ATTRIBUTE);
    this.#calls.push(pinned ? 'popup-rect:floating' : 'popup-rect:native');
    const { dx, dy, width, height } = this.place;
    if (pinned) {
      const read = (name: string): number => parseFloat(this.properties.get(`${POPUP_PROPERTY}${name}`) ?? '0');
      return rectOf({ left: read('left'), top: read('top'), width: read('width'), height });
    }
    const wrapper = this.#wrapper.rect();
    return rectOf({ left: wrapper.left + dx, top: wrapper.top + dy, width, height });
  }

  public nativeBox(): Box {
    const { dx, dy, width, height } = this.place;
    const wrapper = this.#wrapper.rect();
    return { left: wrapper.left + dx, top: wrapper.top + dy, width, height };
  }

  public override setAttribute(name: string, value: string): void {
    this.#logAttribute(name, 'set-attr');
    super.setAttribute(name, value);
  }

  public override removeAttribute(name: string): void {
    this.#logAttribute(name, 'remove-attr');
    super.removeAttribute(name);
  }

  public override toggleAttribute(name: string, force: boolean): boolean {
    this.#logAttribute(name, force ? 'set-attr' : 'remove-attr');
    return super.toggleAttribute(name, force);
  }

  public floatingProperties(): string[] {
    return [...this.properties.keys()].filter((name) => name.startsWith(POPUP_PROPERTY));
  }

  public pinned(): Box {
    const read = (name: string): number => parseFloat(this.properties.get(`${POPUP_PROPERTY}${name}`) ?? 'NaN');
    return { left: read('left'), top: read('top'), width: read('width'), height: this.place.height };
  }

  #logAttribute(name: string, entry: string): void {
    if (name === FLOATING_ATTRIBUTE) {
      this.#calls.push(entry);
    }
  }
}

/** The root of the interface: it holds the popup only while a test says one is open. */
export class FloatingRoot extends FakeElement {
  public popup: FloatingNode | null = null;

  public override querySelector(selector: string): FakeElement | null {
    return selector === POPUP_SELECTOR ? this.popup : super.querySelector(selector);
  }
}

/** A watcher that exposes its callbacks and counts the ones still listening. */
export class FakeWatch {
  public starts = 0;
  #listeners = new Set<() => void>();

  public watch: SubtreeWatcher = (_target, onChange) => {
    this.starts += 1;
    this.#listeners.add(onChange);
    return () => this.#listeners.delete(onChange);
  };

  public get active(): number {
    return this.#listeners.size;
  }

  public change(): void {
    [...this.#listeners].forEach((listener) => listener());
  }
}

/** A resize observer replacement: it records its targets, counts live ones and fires on demand. */
export class FakeResizes {
  public targets: Element[] = [];
  #runs = new Set<() => void>();

  public observe = (target: Element, run: () => void): (() => void) => {
    this.targets.push(target);
    this.#runs.add(run);
    return () => this.#runs.delete(run);
  };

  public get active(): number {
    return this.#runs.size;
  }

  public fire(): void {
    [...this.#runs].forEach((run) => run());
  }
}

/** A frame scheduler run by hand that counts every request. */
export class FakeFrames {
  public requested = 0;
  public cancelled = 0;
  #queue = new Map<number, () => void>();

  public timing = {
    schedule: (run: () => void): number => {
      this.requested += 1;
      this.#queue.set(this.requested, run);
      return this.requested;
    },
    cancel: (handle: unknown): void => {
      this.cancelled += 1;
      this.#queue.delete(handle as number);
    },
  };

  public get pending(): number {
    return this.#queue.size;
  }

  public flush(): void {
    const runs = [...this.#queue.values()];
    this.#queue.clear();
    runs.forEach((run) => run());
  }
}

/** The window of the document: resize listeners are recorded and fired. */
export class FakeView {
  #listeners = new Map<string, Set<() => void>>();

  public addEventListener = (type: string, listener: () => void): void => {
    this.#listeners.set(type, (this.#listeners.get(type) ?? new Set()).add(listener));
  };

  public removeEventListener = (type: string, listener: () => void): void => {
    this.#listeners.get(type)?.delete(listener);
  };

  public count(type: string): number {
    return this.#listeners.get(type)?.size ?? 0;
  }

  public fire(type: string): void {
    [...(this.#listeners.get(type) ?? [])].forEach((listener) => listener());
  }
}

export interface FloatingInit {
  wrapper?: Box;
  place?: PopupPlace;
  className?: string;
}

export const SITE_WRAPPER: Box = { left: 1090, top: 98, width: 0, height: 24 };
export const SITE_PLACE: PopupPlace = { dx: -165, dy: 22, width: 330, height: 347 };
export const BOOKMARK_WRAPPER: Box = { left: 1300, top: 98, width: 20, height: 24 };
export const BOOKMARK_PLACE: PopupPlace = { dx: -336, dy: 22, width: 356, height: 400 };

/** Everything a `FloatingPopup` needs, with the popup closed until `open()` is called. */
export class FloatingScene {
  public calls: string[] = [];
  public column = new FloatingColumn(this.calls);
  public wrapper: FloatingWrapper;
  public popup: FloatingNode;
  public root = new FloatingRoot('div');
  public view = new FakeView();
  public roots = new FakeWatch();
  public attributes = new FakeWatch();
  public resizes = new FakeResizes();
  public frames = new FakeFrames();
  public columnAvailable = true;
  public document: Document;

  constructor({ wrapper = SITE_WRAPPER, place = SITE_PLACE, className = 'button-popup button-popup-center' }: FloatingInit = {}) {
    this.wrapper = new FloatingWrapper(wrapper, this.column, this.calls);
    this.popup = new FloatingNode(this.wrapper, place, this.calls, className);
    this.document = {
      defaultView: this.view,
      documentElement: { clientWidth: VIEWPORT.width, clientHeight: VIEWPORT.height },
    } as unknown as Document;
  }

  public options(): FloatingPopupOptions {
    return {
      document: this.document,
      root: this.root as unknown as Element,
      popup: POPUP_SELECTOR,
      container: (): HTMLElement | null => (this.columnAvailable ? (this.column as unknown as HTMLElement) : null),
      watch: this.roots.watch,
      watchAttributes: this.attributes.watch,
      observeResize: this.resizes.observe,
      timing: this.frames.timing,
    };
  }

  public started(): FloatingPopup {
    const floating = new FloatingPopup(this.options());
    floating.start();
    return floating;
  }

  public open(popup: FloatingNode = this.popup): void {
    this.root.popup = popup;
    this.roots.change();
  }

  public close(): void {
    this.root.popup = null;
    this.roots.change();
  }

  public count(entry: string): number {
    return this.calls.filter((call) => call === entry).length;
  }

  public listeners(): number {
    return this.column.scrollListeners() + this.view.count('resize') + this.resizes.active + this.attributes.active + this.popup.eventListeners();
  }
}

/** A `MutationObserver` that records itself, so a test can fire the callbacks of a module and see the disconnects. */
export class RecordingObserver {
  public static instances: RecordingObserver[] = [];
  public disconnected = false;
  public callback: () => void;

  constructor(callback: () => void) {
    this.callback = callback;
    RecordingObserver.instances.push(this);
  }

  public observe(): void {}

  public disconnect(): void {
    this.disconnected = true;
  }
}

export class QuietResizeObserver {
  public observe(): void {}

  public unobserve(): void {}

  public disconnect(): void {}
}

const SELECTORS_URL = new URL('../../../src/selectors/8.1.json', import.meta.url);
const SUPPORTED = new Set(['is', 'not', 'first-child']);

export const addressFieldBoxSelector = (): string => {
  const parsed = JSON.parse(readFileSync(SELECTORS_URL, 'utf8')) as Record<string, string>;
  const selector = parsed['addressFieldBox'];
  assert.equal(typeof selector, 'string');
  return selector as string;
};

/**
 * Evaluates the two pseudo-classes of the real selector, `:not(:first-child)` (the `:is` scope is not evaluated), and throws on
 * any other one, so that a later change of the selector fails the test instead of passing unchecked.
 */
export function matchesRightBox(selector: string, node: FakeElement): boolean {
  const used = [...selector.matchAll(/:([a-z-]+)/g)].map((match) => match[1] as string);
  const unknown = used.filter((name) => !SUPPORTED.has(name));
  assert.deepEqual(unknown, [], `the test cannot evaluate :${unknown.join(', :')}`);
  const siblings = node.parent?.children ?? [];
  const isFirst = siblings[0] === node;
  return node.className === 'toolbar-insideinput' && !isFirst;
}
