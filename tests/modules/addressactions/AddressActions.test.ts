import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { Logger } from '../../../src/core/support/Logger.js';
import type { ModuleContext } from '../../../src/core/boot/Module.js';
import { SelectorCatalog } from '../../../src/core/dom/SelectorCatalog.js';
import { CopyDocument, FakeClipboard } from '../copyurl/fakes.js';
import { SilentSink } from '../../loader/fakes.js';
import { AddressActions } from '../../../src/modules/addressactions/AddressActions.js';
import { FLOATING_ATTRIBUTE } from '../../../src/modules/addressactions/FloatingPopup.js';
import { ADDRESS_ACTIONS_OPTIONS } from '../../../src/modules/addressactions/AddressActionsOptions.js';
import type { AddressActionsOptions } from '../../../src/modules/addressactions/AddressActionsOptions.js';
import {
  AddressElement,
  AddressTabs,
  EXTENSION_API_MISSING,
  ExtensionButton,
  ExtensionDocument,
  FakeExtensions,
  FloatingScene,
  POPUP_SELECTOR,
  PointerFakes,
  QuietResizeObserver,
  RecordingObserver,
  SITE_INFO_MISSING,
  buttonsOf,
  extensionButtonMissing,
  idsOf,
  toolbarExtension,
} from './fakes.js';
import type { ToolbarExtensionShape } from './fakes.js';

class FakeObserver {
  public observe(): void {}

  public disconnect(): void {}
}

const pointers = new PointerFakes();
let savedObserver: unknown;

beforeEach(() => {
  savedObserver = Reflect.get(globalThis, 'MutationObserver');
  Object.assign(globalThis, { MutationObserver: FakeObserver });
  pointers.install();
});

afterEach(() => {
  Object.assign(globalThis, { MutationObserver: savedObserver });
  pointers.restore();
});

const selectors = new SelectorCatalog(
  {
    browser: '#browser',
    addressFieldBox: '#address-box',
    siteInfoButton: '#site-info',
    extensionButtons: '.toolbar-extensions button',
    bookmarkPopup: POPUP_SELECTOR,
    siteInfoPopup: '#site-popup',
    tabsContainer: '#tabs-container',
    tabAddressField: '.tab-address-field',
    tabAddressInput: '.tab-address-input',
    addressToolbar: '.tab-address-toolbar',
    omniDropdown: '.omni-dropdown',
    tabWebview: '.tab-webview',
    addressNativeControls: '.address-native-control',
    sidebarEnd: '#sidebar-end',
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

function setUp(options: Partial<AddressActionsOptions> = {}, withNative = true): Setup {
  const box = new AddressElement('div');
  const native = new AddressElement('button');
  const field = new TriggerField('div');
  const clipboard = new FakeClipboard();
  const elements: Record<string, AddressElement> = { '#browser': new AddressElement('div'), '#address-box': box };
  elements[selectors.get('tabAddressField')] = field;
  if (withNative) {
    elements['#site-info'] = native;
  }
  const document = new CopyDocument(elements, clipboard);
  const active = { id: 2, active: true, currentWindow: true, url: URL };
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

test('address buttons write nothing to storage', async () => {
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
});

interface ExtensionSetup {
  box: AddressElement;
  native: ExtensionButton | null;
  extensions: FakeExtensions;
  tabs: AddressTabs;
  sink: SilentSink;
  module: AddressActions;
}

interface ExtensionStart {
  priv?: boolean;
  api?: boolean;
  withButton?: boolean;
  list?: ToolbarExtensionShape[];
  extensionId?: string;
}

const PLAIN_START: Required<ExtensionStart> = {
  priv: false,
  api: true,
  withButton: true,
  list: [toolbarExtension('abc')],
  extensionId: '',
};

async function startedWithExtension(start: ExtensionStart = {}): Promise<ExtensionSetup> {
  const { priv, api, withButton, list, extensionId } = { ...PLAIN_START, ...start };
  const setup = setUp({ extensionShortcut: true, extensionId });
  const natives = withButton ? list.map(({ id }) => new ExtensionButton(id)) : [];
  const elements = { ...(setup.context.document as unknown as CopyDocument).elements };
  const clipboard = setup.clipboard;
  const document = new ExtensionDocument(elements, clipboard, natives);
  const extensions = new FakeExtensions(list);
  extensions.works = api;
  const windowId = 1;
  const context = {
    ...setup.context,
    document,
    extensions,
    runtime: { isPrivateWindow: async (): Promise<boolean> => priv, currentWindowId: async (): Promise<number> => windowId },
    windows: { available: true, current: async (): Promise<{ id: number; incognito: boolean }> => ({ id: windowId, incognito: priv }) },
  } as unknown as ModuleContext<AddressActionsOptions>;
  const module = new AddressActions();
  await module.start(context);
  await settle();
  return { box: setup.box, native: natives[0] ?? null, extensions, tabs: setup.tabs, sink: setup.sink, module };
}

const warningsOf = (sink: SilentSink): unknown[] => sink.lines.filter(([level]) => level === 'warn').map((line) => line.at(-1));

test('extension shortcut is not drawn without the extension API', async () => {
  const drawn = await startedWithExtension();
  assert.deepEqual(idsOf(drawn.box), ['extensionShortcut', 'copyLink', 'siteControls']);
  drawn.module.stop();
  const noApi = await startedWithExtension({ api: false });
  assert.deepEqual(idsOf(noApi.box), ['copyLink', 'siteControls']);
  assert.deepEqual(warningsOf(noApi.sink), [EXTENSION_API_MISSING]);
  noApi.module.stop();
  const noButton = await startedWithExtension({ withButton: false });
  assert.deepEqual(idsOf(noButton.box), ['copyLink', 'siteControls']);
  assert.deepEqual(warningsOf(noButton.sink), [extensionButtonMissing('abc')]);
  noButton.module.stop();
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

const shownExtension = (box: AddressElement): string | null | undefined =>
  buttonsOf(box)[0]?.getAttribute('data-extension-id');

const pinnedPair = (first: boolean, second: boolean): ToolbarExtensionShape[] => [
  toolbarExtension('abc', { isOnToolbar: first }),
  toolbarExtension('def', { isOnToolbar: second }),
];

test('extension shortcut skips an extension not pinned to the toolbar', async () => {
  for (const extensionId of ['', 'abc']) {
    const unpinned = await startedWithExtension({ list: pinnedPair(false, true), extensionId });
    assert.equal(shownExtension(unpinned.box), 'def');
    unpinned.module.stop();
  }
  const running = await startedWithExtension({ list: pinnedPair(true, false) });
  assert.equal(shownExtension(running.box), 'abc');
  running.extensions.list = pinnedPair(false, true);
  running.tabs.activateTab(2);
  await settle();
  assert.equal(shownExtension(running.box), 'def');
  assert.deepEqual(idsOf(running.box), ['extensionShortcut', 'copyLink', 'siteControls']);
  running.module.stop();
});

test('extension shortcut is not drawn without a pinned extension', async () => {
  const { box, sink, module } = await startedWithExtension({ list: pinnedPair(false, false) });
  assert.deepEqual(idsOf(box), ['copyLink', 'siteControls']);
  assert.deepEqual(warningsOf(sink), []);
  module.stop();
});

const REPLACED_GLOBALS = ['MutationObserver', 'ResizeObserver', 'requestAnimationFrame', 'cancelAnimationFrame'];

async function withFloatingGlobals(run: () => Promise<void>): Promise<void> {
  const saved = REPLACED_GLOBALS.map((name): [string, unknown] => [name, Reflect.get(globalThis, name) as unknown]);
  RecordingObserver.instances = [];
  Object.assign(globalThis, {
    MutationObserver: RecordingObserver,
    ResizeObserver: QuietResizeObserver,
    requestAnimationFrame: (): number => 0,
    cancelAnimationFrame: (): void => undefined,
  });
  try {
    await run();
  } finally {
    saved.forEach(([name, value]) => Object.assign(globalThis, { [name]: value }));
  }
}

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
