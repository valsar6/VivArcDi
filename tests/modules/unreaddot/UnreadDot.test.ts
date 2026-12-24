import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { ModuleContext } from '../../../src/core/boot/Module.js';
import { BrowserPrefs } from '../../../src/core/browser/BrowserPrefs.js';
import { SelectorCatalog } from '../../../src/core/dom/SelectorCatalog.js';
import { Logger } from '../../../src/core/support/Logger.js';
import { COUNTER_DETECTION_PREF, UnreadDot } from '../../../src/modules/unreaddot/UnreadDot.js';
import { UNREAD_ATTRIBUTE } from '../../../src/modules/unreaddot/DotMarks.js';
import { PINNED_TILE_SOURCE } from '../../../src/shared/tabs/TabBarMarks.js';
import { createDefaultRegistry } from '../../../src/modules/index.js';
import { SilentSink } from '../../loader/fakes.js';
import { FakePrefs } from '../toolbarwaves/fakes.js';
import { FakeObserver, FakeTabs, TilesDocument, UNREAD_TITLE, WORKSPACE, asDocument, installObserver, tab } from './fakes.js';
import type { TileNode } from './fakes.js';

const settle = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

let restoreObserver: () => void;

beforeEach(() => {
  restoreObserver = installObserver();
});

afterEach(() => {
  restoreObserver();
});

interface Setup {
  document: TilesDocument;
  favorites: TileNode;
  pinned: TileNode;
  tabs: FakeTabs;
  prefs: FakePrefs;
  sink: SilentSink;
  context: ModuleContext;
  /** Shows another workspace, with no tab event. */
  show: (workspaceId: string | null) => void;
  followers: () => number;
}

function setUp(extraTabs: chrome.tabs.Tab[] = []): Setup {
  const document = new TilesDocument();
  const favorites = document.addGrid();
  const pinned = document.addGrid(PINNED_TILE_SOURCE);
  document.drawTiles(favorites, ['bm']);
  document.drawTiles(pinned, ['3']);
  const tabs = new FakeTabs([tab(1, { active: true }), tab(2, {}, 'bm'), tab(3, { pinned: true }), ...extraTabs]);
  const prefs = new FakePrefs(null);
  const sink = new SilentSink();
  let current: string | null = String(WORKSPACE);
  const listeners = new Set<() => void>();
  const activeWorkspace = {
    get current(): string | null {
      return current;
    },
    onChange: (listener: () => void): (() => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
  const context = {
    activeWorkspace,
    document: asDocument(document),
    selectors: new SelectorCatalog({ browser: '#browser' }, 'test'),
    logger: new Logger('test', sink),
    tabs,
    prefs: new BrowserPrefs(prefs),
  } as unknown as ModuleContext;
  const show = (workspaceId: string | null): void => {
    current = workspaceId;
    listeners.forEach((listener) => listener());
  };
  return { document, favorites, pinned, tabs, prefs, sink, context, show, followers: (): number => listeners.size };
}

async function started(extraTabs: chrome.tabs.Tab[] = []): Promise<Setup & { module: UnreadDot }> {
  const setup = setUp(extraTabs);
  const module = new UnreadDot();
  module.start(setup.context);
  await settle();
  return { ...setup, module };
}

const marked = (tile: TileNode | undefined): boolean => tile?.hasAttribute(UNREAD_ATTRIBUTE) === true;
const tileOf = (grid: TileNode): TileNode => grid.children[0] as TileNode;
const SHIPPED = JSON.parse(readFileSync(new URL('../../../src/config.json', import.meta.url), 'utf8')) as { styles: string[]; modules: Record<string, { enabled?: boolean }> };
const warnings = (sink: SilentSink): unknown[][] => sink.lines.filter((line) => line[0] === 'warn');

test('unread-dot is off in config.json', () => {
  assert.equal(SHIPPED.modules['unread-dot']?.enabled, false);
  assert.ok(SHIPPED.styles.includes('styles/unread-dot.css'));
});

test('the module adds nothing while it is off', async () => {
  const shipped = createDefaultRegistry().createEnabled(SHIPPED.modules);
  assert.equal(shipped.modules.some(({ id }) => id === UnreadDot.id), false);
  assert.equal(createDefaultRegistry().has(UnreadDot.id), true);
  const { document, tabs, favorites, pinned } = setUp([]);
  tabs.retitle(2, UNREAD_TITLE);
  tabs.retitle(3, UNREAD_TITLE);
  await settle();
  assert.equal(FakeObserver.all.length, 0);
  assert.equal(tabs.listenerCount(), 0);
  assert.equal(document.querySelectorAll(`[${UNREAD_ATTRIBUTE}]`).length, 0);
  assert.equal(marked(tileOf(favorites)) || marked(tileOf(pinned)), false);
});

test('a tile shows the dot while its tab title has a count', async () => {
  const { module, tabs, favorites, pinned } = await started();
  assert.equal(marked(tileOf(favorites)) || marked(tileOf(pinned)), false);
  tabs.retitle(2, UNREAD_TITLE);
  tabs.retitle(3, UNREAD_TITLE);
  await settle();
  assert.equal(marked(tileOf(favorites)), true);
  assert.equal(marked(tileOf(pinned)), true);
  tabs.retitle(2, 'Home / X');
  tabs.retitle(3, 'Home / X');
  await settle();
  assert.equal(marked(tileOf(favorites)), false);
  assert.equal(marked(tileOf(pinned)), false);
  module.stop();
});

test('the unread dot follows the shown workspace', async () => {
  const elsewhere = tab(4, { title: UNREAD_TITLE }, 'bm', WORKSPACE + 1);
  const { module, favorites, show, followers } = await started([elsewhere]);
  assert.equal(marked(tileOf(favorites)), false);
  show(String(WORKSPACE + 1));
  await settle();
  assert.equal(marked(tileOf(favorites)), true);
  show(String(WORKSPACE));
  await settle();
  assert.equal(marked(tileOf(favorites)), false);
  module.stop();
  assert.equal(followers(), 0);
});

test('the dot survives a redraw of the tiles', async () => {
  const { module, document, tabs, favorites } = await started();
  tabs.retitle(2, UNREAD_TITLE);
  await settle();
  const queries = tabs.queries;
  const [tile] = document.drawTiles(favorites, ['bm', 'other']);
  assert.equal(marked(tile), false);
  FakeObserver.fire([{ target: favorites, addedNodes: [tile] }]);
  assert.equal(marked(tile), true);
  assert.equal(marked(favorites.children[1] as TileNode), false);
  assert.equal(tabs.queries, queries);
  module.stop();
});

test('the dot follows the counter detection preference of Vivaldi', async () => {
  const { module, tabs, prefs, favorites } = await started();
  tabs.retitle(2, UNREAD_TITLE);
  await settle();
  assert.equal(marked(tileOf(favorites)), true);
  prefs.edit(COUNTER_DETECTION_PREF, false);
  await settle();
  assert.equal(marked(tileOf(favorites)), false);
  prefs.edit(COUNTER_DETECTION_PREF, true);
  await settle();
  assert.equal(marked(tileOf(favorites)), true);
  module.stop();
});

test('a click on a tile does not clear the dot', async () => {
  const { module, document, tabs, favorites } = await started();
  tabs.retitle(2, UNREAD_TITLE);
  await settle();
  const listeners = (): number => [...document.listeners.values()].flat().length;
  assert.equal(listeners(), 0);
  tileOf(favorites).click();
  await settle();
  assert.equal(marked(tileOf(favorites)), true);
  assert.equal(listeners(), 0);
  module.stop();
});

test('the native fallback grid gets no dot', async () => {
  const setup = setUp();
  setup.tabs.available = false;
  const native = setup.document.addPlain();
  const module = new UnreadDot();
  module.start(setup.context);
  await settle();
  assert.equal(warnings(setup.sink).length, 1);
  assert.equal(FakeObserver.all.length, 0);
  assert.equal(setup.tabs.listenerCount(), 0);
  assert.equal(setup.tabs.queries, 0);
  assert.equal(native.hasAttribute(UNREAD_ATTRIBUTE), false);
  module.stop();
});

test('a pinned row of the list gets no dot', async () => {
  const setup = setUp();
  const row = setup.document.addPlain();
  setup.tabs.tabs[2] = tab(3, { pinned: true, title: UNREAD_TITLE });
  const module = new UnreadDot();
  module.start(setup.context);
  await settle();
  assert.equal(marked(tileOf(setup.pinned)), true);
  assert.equal(marked(row), false);
  assert.equal(setup.document.querySelectorAll(`[${UNREAD_ATTRIBUTE}]`).length, 1);
  module.stop();
});

test('the module does not start in a private window', () => {
  assert.equal(UnreadDot.privateWindows, 'never');
  const created = createDefaultRegistry().createEnabled({ 'unread-dot': { enabled: true } }, true);
  assert.deepEqual(created.modules, []);
  assert.equal(created.skipped.window, 1);
});

test('the dots go when the module stops', async () => {
  const { module, document, tabs } = await started();
  tabs.retitle(2, UNREAD_TITLE);
  await settle();
  assert.equal(document.querySelectorAll(`[${UNREAD_ATTRIBUTE}]`).length, 1);
  module.stop();
  assert.equal(document.querySelectorAll(`[${UNREAD_ATTRIBUTE}]`).length, 0);
  assert.equal(tabs.listenerCount(), 0);
  assert.ok(FakeObserver.all.every((observer) => observer.disconnected));
});

test('a failed read keeps the dots and logs the error', async () => {
  const { module, tabs, sink, favorites } = await started();
  tabs.retitle(2, UNREAD_TITLE);
  await settle();
  tabs.failing = true;
  tabs.retitle(2, 'Home / X');
  await settle();
  assert.equal(marked(tileOf(favorites)), true);
  assert.equal(sink.lines.filter((line) => line[0] === 'error').length, 1);
  module.stop();
});

test('a missing tab event is warned once and the others still work', async () => {
  const setup = setUp();
  setup.tabs.missing.add('onCreated');
  setup.tabs.missing.add('onRemoved');
  const module = new UnreadDot();
  module.start(setup.context);
  await settle();
  assert.equal(warnings(setup.sink).length, 1);
  setup.tabs.retitle(2, UNREAD_TITLE);
  await settle();
  assert.equal(marked(tileOf(setup.favorites)), true);
  module.stop();
});

test('a change that draws no tile leaves the dots alone', async () => {
  const { module, document, tabs, favorites } = await started();
  tabs.retitle(2, UNREAD_TITLE);
  await settle();
  tileOf(favorites).removeAttribute(UNREAD_ATTRIBUTE);
  FakeObserver.fire([{ target: document.addPlain(), addedNodes: [document.addPlain()] }]);
  assert.equal(marked(tileOf(favorites)), false);
  module.stop();
});
