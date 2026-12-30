import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { Logger } from '../../../src/core/support/Logger.js';
import type { ModuleContext } from '../../../src/core/boot/Module.js';
import { SelectorCatalog } from '../../../src/core/dom/SelectorCatalog.js';
import { FakeClipboard } from '../copyurl/fakes.js';
import type { CopyDocument } from '../copyurl/fakes.js';
import { SilentSink } from '../../loader/fakes.js';
import { AddressActions } from '../../../src/modules/addressactions/AddressActions.js';
import { AddressIcons } from '../../../src/modules/addressactions/AddressIcons.js';
import { ExtensionIcon } from '../../../src/modules/addressactions/ExtensionIcon.js';
import { FLOATING_ATTRIBUTE } from '../../../src/modules/addressactions/FloatingPopup.js';
import {
  NATIVE_PAGE_BUTTON_ATTRIBUTE,
  NATIVE_PAGE_BUTTON_POPUP,
  PAGE_BUTTONS_ATTRIBUTE,
} from '../../../src/modules/addressactions/NativePageButtons.js';
import type { FakeElement } from '../peek/fakes.js';
import { PinnedExtensions } from '../../../src/modules/addressactions/PinnedExtensions.js';
import type { VersionedStorage } from '../../../src/core/browser/StoredFormat.js';
import { ADDRESS_ACTIONS_OPTIONS } from '../../../src/modules/addressactions/AddressActionsOptions.js';
import type { AddressActionsOptions } from '../../../src/modules/addressactions/AddressActionsOptions.js';
import {
  AddressElement,
  AddressTabs,
  EXTENSION_API_MISSING,
  ExtensionButton,
  ExtensionDocument,
  FloatingRoot,
  FloatingScene,
  POPUP_SELECTOR,
  PointerFakes,
  QuietResizeObserver,
  RecordingObserver,
  SEQUENCE,
  SITE_INFO_MISSING,
  activeTab,
  buttonsOf,
  idsOf,
  toolbarExtension,
} from './fakes.js';
import type { FloatingNode, ToolbarExtensionShape } from './fakes.js';
import { ModuleDocument, ModuleExtensions, OWN_ID, WINDOW_ID, memoryStorage, windowServices } from './moduleFakes.js';
import { PanelNode } from './panel/fakes.js';

class FakeObserver {
  public observe(): void {}

  public disconnect(): void {}
}

class FiringObserver {
  public static instances: FiringObserver[] = [];
  public disconnected = false;
  #callback: () => void;

  constructor(callback: () => void) {
    this.#callback = callback;
    FiringObserver.instances.push(this);
  }

  public observe(): void {}

  public disconnect(): void {
    this.disconnected = true;
  }

  public fire(): void {
    this.#callback();
  }
}

const pointers = new PointerFakes();
const REPLACED_GLOBALS = ['MutationObserver', 'ResizeObserver', 'requestAnimationFrame', 'cancelAnimationFrame'];
let saved: Array<[string, unknown]> = [];

beforeEach(() => {
  saved = REPLACED_GLOBALS.map((name): [string, unknown] => [name, Reflect.get(globalThis, name) as unknown]);
  Object.assign(globalThis, {
    MutationObserver: FakeObserver,
    ResizeObserver: QuietResizeObserver,
    requestAnimationFrame: (): number => 0,
    cancelAnimationFrame: (): void => undefined,
  });
  pointers.install();
});

afterEach(() => {
  saved.forEach(([name, value]) => Object.assign(globalThis, { [name]: value }));
  pointers.restore();
});

const selectors = new SelectorCatalog(
  {
    browser: '#browser',
    addressFieldBox: '#address-box',
    siteInfoButton: '#site-info',
    extensionButtons: '.toolbar-extensions button',
    bookmarkPopup: POPUP_SELECTOR,
    bookmarkButton: '.bookmark-button',
    siteInfoPopup: '#site-popup',
    tabsContainer: '#tabs-container',
    tabAddressField: '.tab-address-field',
    tabAddressInput: '.tab-address-input',
    addressToolbar: '.tab-address-toolbar',
    omniDropdown: '.omni-dropdown',
    tabWebview: '.tab-webview',
    addressNativeControls: '.address-native-control',
    sidebarEnd: '#sidebar-end',
    addressFieldItems: '.address-field-item',
    captureButton: '.capture-button',
    extensionPopup: '.extension-popup',
    tabStrip: '.tab-strip',
  },
  'test',
);
const settle = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));
const URL = 'https://active.example/';

class TriggerField extends AddressElement {
  public asked = 0;

  public contains(_target: unknown): boolean {
    this.asked += 1;
    return false;
  }
}

interface Setup {
  context: ModuleContext<AddressActionsOptions>;
  box: AddressElement;
  native: AddressElement;
  field: TriggerField;
  tabs: AddressTabs;
  clipboard: FakeClipboard;
  sink: SilentSink;
  touched: string[];
}

function setUp(options: Partial<AddressActionsOptions> = {}, withNative = true, items: AddressElement[] = []): Setup {
  const box = new AddressElement('div');
  const native = new AddressElement('button');
  const field = new TriggerField('div');
  const clipboard = new FakeClipboard();
  const elements: Record<string, AddressElement> = { '#browser': new AddressElement('div'), '#address-box': box };
  elements[selectors.get('tabAddressField')] = field;
  if (withNative) {
    elements['#site-info'] = native;
  }
  const document = new ExtensionDocument(elements, clipboard, [], items);
  const active = activeTab(2, URL);
  const tabs = new AddressTabs([active]);
  const sink = new SilentSink();
  const touched: string[] = [];
  const storage = new Proxy({}, { get: (_target, key): undefined => void touched.push(String(key)) });
  const context = {
    document,
    selectors,
    logger: new Logger('test', sink),
    options: { ...ADDRESS_ACTIONS_OPTIONS.defaults, extensionShortcut: false, ...options },
    tabs,
    storage,
    syncAreaStorage: storage,
    extensions: new ModuleExtensions([]),
    ...windowServices(),
  } as unknown as ModuleContext<AddressActionsOptions>;
  return { context, box, native, field, tabs, clipboard, sink, touched };
}

async function started(options: Partial<AddressActionsOptions> = {}, withNative = true): Promise<Setup & { module: AddressActions }> {
  const setup = setUp(options, withNative);
  const module = new AddressActions();
  await module.start(setup.context);
  await settle();
  return { ...setup, module };
}

const TRANSLATE_UUID = '1b4e28ba-2fa1-11d2-883f-0016d3cca427';
const TRANSLATE_CLASS = `button-toolbar ${TRANSLATE_UUID}`;

function translateItem(classes = TRANSLATE_CLASS): AddressElement {
  const item = new AddressElement('div');
  item.setAttribute('class', classes);
  return item;
}

interface TranslateTools {
  pageTools: object;
  calls: unknown[][];
  announce: (tabId: number, translated: boolean, error?: string) => void;
  listeners: () => number;
}

function translatableTools(): TranslateTools {
  const listeners = new Set<(tabId: number, translated: boolean, error?: string) => void>();
  const calls: unknown[][] = [];
  const pageTools = {
    canMakeQrCode: (): boolean => false,
    canTranslate: (): boolean => true,
    qrCode: async (): Promise<string> => '',
    revertTranslation: async (tabId: number): Promise<boolean> => {
      calls.push(['revertTranslation', tabId]);
      return true;
    },
    onTranslationChanged: (listener: (tabId: number, translated: boolean, error?: string) => void): (() => void) => {
      listeners.add(listener);
      return (): void => void listeners.delete(listener);
    },
  };
  return {
    pageTools,
    calls,
    announce: (tabId, translated, error): void => listeners.forEach((listener) => listener(tabId, translated, error)),
    listeners: (): number => listeners.size,
  };
}

function translateSetup(
  options: Partial<AddressActionsOptions> = {},
  classes = TRANSLATE_CLASS,
): Setup & { tools: TranslateTools; item: AddressElement } {
  const item = translateItem(classes);
  const setup = setUp(options, true, [item]);
  const tools = translatableTools();
  const context = { ...setup.context, pageTools: tools.pageTools } as unknown as ModuleContext<AddressActionsOptions>;
  return { ...setup, context, tools, item };
}

async function startModule(setup: Setup): Promise<AddressActions> {
  const module = new AddressActions();
  await module.start(setup.context);
  await settle();
  return module;
}

async function flushFrames(frames: Array<() => void>): Promise<void> {
  for (let round = 0; round < 5 && frames.length > 0; round += 1) {
    frames.splice(0).forEach((run) => run());
    await settle();
  }
}

test('site controls is not drawn without the native button', async () => {
  const { module, box, sink } = await started({}, false);
  assert.deepEqual(idsOf(box), ['copyLink']);
  const warnings = sink.lines.filter(([level]) => level === 'warn');
  assert.deepEqual(warnings.map((line) => line.at(-1)), [SITE_INFO_MISSING]);
  module.stop();
});

test('a disabled address button is not drawn', async () => {
  const noCopy = await started({ copyLink: false });
  assert.deepEqual(idsOf(noCopy.box), ['siteControls']);
  noCopy.module.stop();
  const noSite = await started({ siteControls: false });
  assert.deepEqual(idsOf(noSite.box), ['copyLink']);
  noSite.module.stop();
  const none = await started({ copyLink: false, siteControls: false });
  assert.deepEqual(idsOf(none.box), []);
  none.module.stop();
});

test('translate is the first address button while vivaldi offers it', async () => {
  const setup = translateSetup();
  const module = await startModule(setup);
  assert.deepEqual(idsOf(setup.box), ['translate', 'copyLink', 'siteControls']);
  const first = buttonsOf(setup.box)[0] as PanelNode | undefined;
  assert.equal(first?.getAttribute('aria-label'), 'Translate');
  assert.equal(first?.innerHTML, AddressIcons.translate);
  assert.equal(first?.getAttribute('aria-pressed'), null);
  first?.dispatch('click');
  await settle();
  assert.deepEqual(setup.item.received, SEQUENCE);
  assert.deepEqual(setup.tools.calls, []);
  module.stop();
});

test('translate is not drawn without the marked native item', async () => {
  const setup = translateSetup({}, 'button-toolbar');
  const module = await startModule(setup);
  assert.deepEqual(idsOf(setup.box), ['copyLink', 'siteControls']);
  assert.equal(setup.item.hasAttribute(NATIVE_PAGE_BUTTON_ATTRIBUTE), false);
  module.stop();
});

test('translate is not drawn when its option is off', async () => {
  const setup = translateSetup({ translate: false });
  const module = await startModule(setup);
  assert.deepEqual(idsOf(setup.box), ['copyLink', 'siteControls']);
  assert.equal(setup.item.hasAttribute(NATIVE_PAGE_BUTTON_ATTRIBUTE), true);
  module.stop();
});

test('translate joins the address buttons when the native mark changes', async () => {
  FiringObserver.instances = [];
  const frames: Array<() => void> = [];
  Object.assign(globalThis, {
    MutationObserver: FiringObserver,
    requestAnimationFrame: (run: () => void): number => frames.push(run),
  });
  const setup = translateSetup({}, 'button-toolbar');
  const module = await startModule(setup);
  await flushFrames(frames);
  assert.deepEqual(idsOf(setup.box), ['copyLink', 'siteControls']);
  setup.item.setAttribute('class', TRANSLATE_CLASS);
  FiringObserver.instances.filter((observer) => !observer.disconnected).forEach((observer) => observer.fire());
  await flushFrames(frames);
  assert.deepEqual(idsOf(setup.box), ['translate', 'copyLink', 'siteControls']);
  module.stop();
});

test('address actions follow the translate button without the panel', async () => {
  const setup = translateSetup({ copyLink: false, siteControls: false, extensionShortcut: false });
  const module = await startModule(setup);
  assert.deepEqual(idsOf(setup.box), ['translate']);
  assert.equal(setup.tools.listeners(), 1);
  module.stop();
  assert.equal(setup.tools.listeners(), 0);
});

test('address actions read the active tab again when the tab changes', async () => {
  const setup = translateSetup();
  setup.tabs.tabs.set(3, { ...activeTab(3, 'https://second.example/'), active: false });
  const module = await startModule(setup);
  setup.tools.announce(2, true);
  await settle();
  const lit = buttonsOf(setup.box)[0];
  assert.equal(lit?.getAttribute('aria-label'), 'Show original');
  assert.equal(lit?.getAttribute('aria-pressed'), 'true');
  setup.tabs.activateTab(3);
  await settle();
  const plain = buttonsOf(setup.box)[0];
  assert.equal(plain?.getAttribute('aria-label'), 'Translate');
  assert.equal(plain?.getAttribute('aria-pressed'), null);
  module.stop();
});

test('address actions close a native popup with Escape and stop listening', async () => {
  const { module, context } = await started();
  const document = context.document as unknown as ExtensionDocument;
  const keydown = (): number => document.root.listeners.get('keydown')?.size ?? 0;
  assert.equal(keydown(), 2);
  const popup = new AddressElement('div');
  const button = new AddressElement('button');
  document.elements[POPUP_SELECTOR] = popup;
  document.elements['.bookmark-button'] = button;
  document.root.dispatch('keydown', { key: 'Escape' });
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.deepEqual(button.received, [...SEQUENCE]);
  module.stop();
  assert.equal(keydown(), 0);
});

interface ExtensionStart {
  priv: boolean;
  api: boolean;
  list: ToolbarExtensionShape[];
  pins: string[];
  storage: VersionedStorage | null;
  others: ModuleExtensions['others'];
  natives: string[];
  off: string[];
}

const plainStart = (): ExtensionStart => ({
  priv: false,
  api: true,
  list: [toolbarExtension('abc')],
  pins: ['abc'],
  storage: null,
  others: [],
  natives: [],
  off: [],
});

interface ExtensionSetup {
  box: AddressElement;
  root: PanelNode;
  natives: ExtensionButton[];
  extensions: ModuleExtensions;
  pinned: PinnedExtensions;
  tabs: AddressTabs;
  sink: SilentSink;
  touched: string[];
  module: AddressActions;
}

function storedPins(ids: string[]): VersionedStorage {
  const storage = memoryStorage();
  const pinned = new PinnedExtensions(storage);
  ids.forEach((id) => pinned.pin(id));
  return storage;
}

async function startedWithExtension(overrides: Partial<ExtensionStart> = {}): Promise<ExtensionSetup> {
  const start = { ...plainStart(), ...overrides };
  const { priv, api, list, pins, others, off } = start;
  const setup = setUp({ extensionShortcut: true });
  const storage = start.storage ?? storedPins(pins);
  const natives = start.natives.map((id) => new ExtensionButton(id));
  const root = new PanelNode('div');
  const elements = { ...(setup.context.document as unknown as CopyDocument).elements, '#browser': root };
  const document = new ModuleDocument(elements, setup.clipboard, natives);
  const extensions = Object.assign(new ModuleExtensions(list), { works: api, others });
  off.forEach((id) => extensions.off.add(id));
  const context = {
    ...setup.context,
    ...windowServices(priv),
    document,
    extensions,
    syncAreaStorage: storage,
  } as unknown as ModuleContext<AddressActionsOptions>;
  const module = new AddressActions();
  await module.start(context);
  await settle();
  const { box, tabs, sink, touched } = setup;
  const pinned = new PinnedExtensions(storage);
  return { box, root, natives, extensions, pinned, tabs, sink, touched, module };
}

const warningsOf = (sink: SilentSink): unknown[] => sink.lines.filter(([level]) => level === 'warn').map((line) => line.at(-1));

const fieldExtensions = (box: AddressElement): Array<string | null> =>
  buttonsOf(box)
    .filter((button) => button.hasAttribute('data-extension-id'))
    .map((button) => button.getAttribute('data-extension-id'));

function siteButton(box: AddressElement): PanelNode {
  const button = buttonsOf(box).at(-1);
  assert.equal(button?.getAttribute('data-vivarcdi-address-action'), 'siteControls');
  return button as PanelNode;
}

const panelOf = (root: PanelNode): PanelNode | null => root.querySelector('[data-vivarcdi-site-controls]');

async function openPanel({ box, root }: ExtensionSetup): Promise<PanelNode> {
  siteButton(box).click();
  await settle();
  const panel = panelOf(root);
  assert.ok(panel);
  return panel;
}

function tileOf(panel: PanelNode, extension: string): PanelNode {
  const tile = panel.querySelector(`button[data-vivarcdi-extension-tile][data-extension-id="${extension}"]`);
  assert.ok(tile, `the grid has no tile ${extension}`);
  return tile;
}

function choose(panel: PanelNode, extension: string, item: string): void {
  const tile = tileOf(panel, extension);
  if (tile.getAttribute('aria-expanded') !== 'true') tile.fire('contextmenu');
  const button = panel.querySelector(`button[data-vivarcdi-item="${item}"]`);
  assert.ok(button, `the menu has no item ${item}`);
  button.click();
}

const two = (): ToolbarExtensionShape[] => [toolbarExtension('abc'), toolbarExtension('def')];

test('address buttons write nothing to storage but the pinned set', async () => {
  const { module, box, tabs, clipboard, touched } = await started();
  const [copy] = buttonsOf(box);
  assert.ok(copy);
  copy.dispatch('click');
  await settle();
  assert.deepEqual(clipboard.written, [URL]);
  tabs.emit(2, { url: 'https://other.example/' });
  tabs.activateTab(2);
  await settle();
  module.stop();
  assert.deepEqual(touched, []);

  const written: string[] = [];
  const memory = memoryStorage();
  const storage = {
    read: memory.read.bind(memory),
    setItem: (key: string, value: string): void => {
      written.push(key);
      memory.setItem(key, value);
    },
  } as unknown as VersionedStorage;
  const setup = await startedWithExtension({ list: two(), storage });
  setup.tabs.activateTab(2);
  await settle();
  assert.deepEqual(written, []);
  choose(await openPanel(setup), 'def', 'pin');
  await settle();
  assert.deepEqual(written, ['vivarcdi.pinnedExtensions']);
  assert.deepEqual(setup.touched, []);
  setup.module.stop();
});

test('extension shortcut is not drawn without the extension API', async () => {
  const drawn = await startedWithExtension();
  assert.deepEqual(idsOf(drawn.box), ['extensionShortcut', 'copyLink', 'siteControls']);
  drawn.module.stop();
  const noApi = await startedWithExtension({ api: false });
  assert.deepEqual(idsOf(noApi.box), ['copyLink', 'siteControls']);
  noApi.tabs.activateTab(2);
  await settle();
  assert.deepEqual(warningsOf(noApi.sink), [EXTENSION_API_MISSING]);
  noApi.module.stop();
});

test('extension shortcut is not drawn in a private window', async () => {
  const normal = await startedWithExtension();
  assert.deepEqual(idsOf(normal.box), ['extensionShortcut', 'copyLink', 'siteControls']);
  normal.module.stop();
  const priv = await startedWithExtension({ priv: true });
  assert.deepEqual(idsOf(priv.box), ['copyLink', 'siteControls']);
  assert.deepEqual(warningsOf(priv.sink), []);
  priv.module.stop();
});

test('extension shortcut ignores the toolbar pinning of Vivaldi', async () => {
  const list = [toolbarExtension('abc', { isOnToolbar: true }), toolbarExtension('def', { isOnToolbar: false })];
  const { box, module } = await startedWithExtension({ list, pins: ['def'] });
  assert.deepEqual(fieldExtensions(box), ['def']);
  module.stop();
});

test('extension shortcut is not drawn without a pinned extension', async () => {
  const { box, sink, module } = await startedWithExtension({ list: two(), pins: [] });
  assert.deepEqual(idsOf(box), ['copyLink', 'siteControls']);
  assert.deepEqual(warningsOf(sink), []);
  module.stop();
});

test('extension shortcut shows the icon and tooltip of each pinned extension', async () => {
  const list = [toolbarExtension('first', { badgeTooltip: 'First tip' }), toolbarExtension('second')];
  const { box, module } = await startedWithExtension({ list, pins: ['second', 'first'] });
  const [first, second] = buttonsOf(box) as PanelNode[];
  assert.deepEqual(fieldExtensions(box), ['first', 'second']);
  assert.equal(first?.getAttribute('aria-label'), 'First tip');
  assert.equal(second?.getAttribute('aria-label'), 'Extension second');
  assert.ok(first?.innerHTML.includes('chrome://extension-icon/first/16/1'));
  assert.ok(first?.innerHTML.includes('chrome://extension-icon/first/32/1'));
  module.stop();
});

test('the pinned button of an extension with no icon shows the island', async () => {
  const bare = { id: 'bare', name: 'Bare', type: 'extension', enabled: true, mayDisable: true, optionsUrl: '' };
  const { box, module } = await startedWithExtension({ list: [], others: [bare], pins: ['bare'] });
  assert.equal((buttonsOf(box) as PanelNode[])[0]?.innerHTML, ExtensionIcon.island(16));
  module.stop();
});

test('extension shortcut keeps the pinned extensions when pinning is not reported', async () => {
  const list = two();
  assert.ok(list.every((extension) => !('isOnToolbar' in extension)));
  const { box, tabs, module } = await startedWithExtension({ list, pins: ['def'] });
  assert.deepEqual(fieldExtensions(box), ['def']);
  tabs.activateTab(2);
  await settle();
  assert.deepEqual(fieldExtensions(box), ['def']);
  module.stop();
});

test('pin and unpin update the address field', async () => {
  const setup = await startedWithExtension({ list: two(), pins: [] });
  const { box, root, pinned, module } = setup;
  const anchor = siteButton(box);
  const panel = await openPanel(setup);
  choose(panel, 'def', 'pin');
  assert.deepEqual(fieldExtensions(box), ['def']);
  choose(panel, 'abc', 'pin');
  assert.deepEqual(fieldExtensions(box), ['abc', 'def']);
  choose(panel, 'abc', 'unpin');
  assert.deepEqual(fieldExtensions(box), ['def']);
  assert.equal(siteButton(box), anchor);
  assert.equal(panelOf(root), panel);
  assert.deepEqual(pinned.ids(), ['def']);
  module.stop();
});

test('address field shows every pinned extension', async () => {
  const theme = { id: 'theme', name: 'Theme', type: 'theme', enabled: true, mayDisable: true, optionsUrl: '' };
  const own = { ...theme, id: OWN_ID, type: 'extension' };
  const list = [toolbarExtension('abc'), toolbarExtension('def'), toolbarExtension('off')];
  const pins = ['off', 'def', 'gone', 'theme', OWN_ID, 'abc'];
  const setup = await startedWithExtension({ list, pins, off: ['off'], others: [theme, own] });
  const { box, pinned, extensions, tabs, module } = setup;
  assert.deepEqual(idsOf(box), ['extensionShortcut', 'extensionShortcut', 'copyLink', 'siteControls']);
  assert.deepEqual(fieldExtensions(box), ['abc', 'def']);
  extensions.off.add('def');
  tabs.activateTab(2);
  await settle();
  assert.deepEqual(fieldExtensions(box), ['abc']);
  assert.deepEqual(pinned.ids(), pins);
  assert.equal('extensionId' in ADDRESS_ACTIONS_OPTIONS.defaults, false);
  module.stop();
});

test('private window shows no extensions', async () => {
  const touched: string[] = [];
  const storage = new Proxy({}, { get: (_target, key): undefined => void touched.push(String(key)) });
  const setup = await startedWithExtension({ priv: true, storage: storage as VersionedStorage });
  const panel = await openPanel(setup);
  const sections = panel.querySelectorAll('section').map((node) => node.getAttribute('data-vivarcdi-section'));
  assert.deepEqual(sections, ['site', 'page-actions', 'site-settings', 'footer']);
  assert.deepEqual(idsOf(setup.box), ['copyLink', 'siteControls']);
  assert.equal(setup.extensions.reads, 0);
  assert.deepEqual(touched, []);
  setup.module.stop();
});

test('the extensions are read once at each opening of the panel', async () => {
  const setup = await startedWithExtension({ list: two() });
  const before = setup.extensions.reads;
  await openPanel(setup);
  assert.equal(setup.extensions.reads, before + 1);
  setup.module.stop();
  assert.equal(panelOf(setup.root), null);
});

test('turning an extension off in the panel drops its button', async () => {
  const setup = await startedWithExtension({ list: two(), pins: ['abc', 'def'] });
  choose(await openPanel(setup), 'abc', 'turn-off');
  await settle();
  assert.deepEqual(fieldExtensions(setup.box), ['def']);
  setup.module.stop();
});

test('a click on a tile of the panel opens the popup of the extension through its native button', async () => {
  const setup = await startedWithExtension({ list: two(), pins: [], natives: ['def'] });
  tileOf(await openPanel(setup), 'def').click();
  await settle();
  assert.equal(panelOf(setup.root), null);
  assert.deepEqual(setup.natives[0]?.received, SEQUENCE);
  assert.deepEqual(setup.extensions.executed, []);
  setup.module.stop();
});

test('a click on a tile without a native toolbar button runs the action in this window', async () => {
  const setup = await startedWithExtension({ pins: [] });
  tileOf(await openPanel(setup), 'abc').click();
  await settle();
  assert.deepEqual(setup.extensions.executed, [['abc', WINDOW_ID]]);
  setup.module.stop();
});

test('the site controls panel closes on a tab change of this window only', async () => {
  const setup = await startedWithExtension();
  const panel = await openPanel(setup);
  setup.tabs.activatedListeners.forEach((listener) => listener({ tabId: 9, windowId: WINDOW_ID + 1 }));
  assert.equal(panelOf(setup.root), panel);
  setup.tabs.activateTab(2);
  assert.equal(panelOf(setup.root), null);
  setup.module.stop();
});

async function withFloatingGlobals(run: () => Promise<void>): Promise<void> {
  RecordingObserver.instances = [];
  Object.assign(globalThis, { MutationObserver: RecordingObserver });
  await run();
}

test('a change of the interface redraws the buttons without reading the extensions', async () => {
  await withFloatingGlobals(async () => {
    const frames: Array<() => void> = [];
    Object.assign(globalThis, { requestAnimationFrame: (run: () => void): number => frames.push(run) });
    const { extensions, module } = await startedWithExtension();
    const before = extensions.reads;
    RecordingObserver.instances.forEach((observer) => observer.callback());
    frames.splice(0).forEach((run) => run());
    await settle();
    assert.equal(extensions.reads, before);
    module.stop();
  });
});

test('address actions mark the native page buttons while they run', async () => {
  const setup = setUp();
  const translate = new AddressElement('div');
  translate.setAttribute('class', 'button-toolbar 0f0e0d0c-0b0a-0908-0706-050403020100');
  const document = setup.context.document as unknown as ExtensionDocument;
  Object.assign(document, {
    querySelectorAll: (selector: string): AddressElement[] => (selector === '.address-field-item' ? [translate] : []),
  });
  const module = new AddressActions();
  await module.start(setup.context);
  const root = document.elements['#browser'];
  assert.equal(root?.hasAttribute(PAGE_BUTTONS_ATTRIBUTE), true);
  assert.equal(translate.hasAttribute(NATIVE_PAGE_BUTTON_ATTRIBUTE), true);
  module.stop();
  assert.equal(root?.hasAttribute(PAGE_BUTTONS_ATTRIBUTE), false);
  assert.equal(translate.hasAttribute(NATIVE_PAGE_BUTTON_ATTRIBUTE), false);
});

test('address actions follow the translations from their start to their stop', async () => {
  const setup = setUp();
  const listeners = new Set<unknown>();
  const pageTools = {
    canTranslate: (): boolean => true,
    onTranslationChanged: (listener: unknown): (() => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
  const module = new AddressActions();
  await module.start({ ...setup.context, pageTools } as unknown as ModuleContext<AddressActionsOptions>);
  assert.equal(listeners.size, 1);
  module.stop();
  assert.equal(listeners.size, 0);
});

async function startedWithPopup(available: boolean): Promise<{ scene: FloatingScene; module: AddressActions }> {
  const setup = setUp();
  setup.tabs.available = available;
  const scene = new FloatingScene();
  scene.root.popup = scene.popup;
  const document = setup.context.document as unknown as CopyDocument;
  document.elements['#browser'] = scene.root;
  document.elements['#tabs-container'] = scene.column;
  Object.assign(document, { documentElement: Reflect.get(scene.document, 'documentElement') });
  Object.assign(document.defaultView, { addEventListener: scene.view.addEventListener, removeEventListener: scene.view.removeEventListener });
  const module = new AddressActions();
  await module.start(setup.context);
  await settle();
  RecordingObserver.instances.forEach((observer) => observer.callback());
  return { scene, module };
}

class DualRoot extends FloatingRoot {
  public popups = new Map<string, FloatingNode | null>();

  public override querySelector(selector: string): FakeElement | null {
    return this.popups.has(selector) ? (this.popups.get(selector) ?? null) : super.querySelector(selector);
  }
}

test('address actions float the native translate popup', async () => {
  await withFloatingGlobals(async () => {
    const setup = setUp();
    setup.tabs.available = true;
    const scene = new FloatingScene();
    const nativeScene = new FloatingScene({
      wrapper: { left: 100, top: 200, width: 0, height: 22 },
      place: { dx: 0, dy: 22, width: 300, height: 235 },
      className: 'button-popup',
    });
    const root = new DualRoot();
    root.popups.set(POPUP_SELECTOR, scene.popup);
    root.popups.set(NATIVE_PAGE_BUTTON_POPUP, nativeScene.popup);
    const document = setup.context.document as unknown as CopyDocument;
    document.elements['#browser'] = root;
    document.elements['#tabs-container'] = scene.column;
    Object.assign(document, { documentElement: Reflect.get(scene.document, 'documentElement') });
    Object.assign(document.defaultView, {
      addEventListener: scene.view.addEventListener,
      removeEventListener: scene.view.removeEventListener,
    });
    const module = new AddressActions();
    await module.start(setup.context);
    await settle();
    RecordingObserver.instances.forEach((observer) => observer.callback());
    assert.equal(nativeScene.popup.hasAttribute(FLOATING_ATTRIBUTE), true);
    assert.equal(scene.column.scrollListeners(), 2);
    module.stop();
    assert.equal(nativeScene.popup.hasAttribute(FLOATING_ATTRIBUTE), false);
    assert.equal(scene.column.scrollListeners(), 0);
  });
});

test('address actions start and stop the floating popup', async () => {
  await withFloatingGlobals(async () => {
    const { scene, module } = await startedWithPopup(true);
    assert.equal(scene.popup.hasAttribute(FLOATING_ATTRIBUTE), true);
    assert.equal(scene.column.scrollListeners(), 1);
    module.stop();
    assert.equal(scene.popup.hasAttribute(FLOATING_ATTRIBUTE), false);
    assert.equal(scene.column.scrollListeners(), 0);
    assert.equal(RecordingObserver.instances.length > 0, true);
    RecordingObserver.instances.forEach((observer) => assert.equal(observer.disconnected, true));
    module.stop();
    RecordingObserver.instances = [];
    const off = await startedWithPopup(false);
    assert.equal(off.scene.popup.hasAttribute(FLOATING_ATTRIBUTE), false);
    assert.equal(RecordingObserver.instances.length, 0);
    off.module.stop();
  });
});

function listenersOn(context: ModuleContext<AddressActionsOptions>, type: string): number {
  return (context.document as unknown as CopyDocument).root.listeners.get(type)?.size ?? 0;
}

test('address edit popup option off leaves the native field', async () => {
  const off = await started();
  assert.equal(listenersOn(off.context, 'pointerdown'), 0);
  assert.equal(listenersOn(off.context, 'focusin'), 0);
  assert.equal(off.field.attributes.size, 0);
  assert.equal(off.field.properties.size, 0);
  assert.equal(off.field.asked, 0);
  assert.deepEqual(idsOf(off.box), ['copyLink', 'siteControls']);
  off.module.stop();
  assert.equal(listenersOn(off.context, 'focusin'), 0);

  const on = await started({ copyLink: false, siteControls: false, extensionShortcut: false, addressEdit: true });
  assert.equal(listenersOn(on.context, 'pointerdown'), 1);
  assert.equal(listenersOn(on.context, 'focusin'), 1);
  assert.equal(on.field.attributes.size, 0);
  assert.equal(on.field.properties.size, 0);
  assert.deepEqual(idsOf(on.box), []);
  const copy = on.context.document as unknown as CopyDocument;
  const outside = new AddressElement('span');
  copy.root.dispatch('pointerdown', { isTrusted: true, target: outside });
  copy.root.dispatch('focusin', { target: outside });
  assert.equal(on.field.asked, 2);
  assert.equal(on.field.attributes.size, 0);
  assert.equal(on.field.properties.size, 0);
  on.module.stop();
  assert.equal(listenersOn(on.context, 'pointerdown'), 0);
  assert.equal(listenersOn(on.context, 'focusin'), 0);
  copy.root.dispatch('pointerdown', { isTrusted: true, target: outside });
  copy.root.dispatch('focusin', { target: outside });
  assert.equal(on.field.asked, 2);
  assert.equal(on.field.attributes.size, 0);
});
