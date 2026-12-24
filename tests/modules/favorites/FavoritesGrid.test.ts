import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { Logger } from '../../../src/core/support/Logger.js';
import { SelectorCatalog } from '../../../src/core/dom/SelectorCatalog.js';
import type { ModuleContext } from '../../../src/core/boot/Module.js';
import type { FavoritesGridOptions } from '../../../src/modules/favorites/FavoritesGridOptions.js';
import { FAVORITE_ATTRIBUTE, GRID_ATTRIBUTE } from '../../../src/modules/favorites/FavoriteTagger.js';
import { FavoritesGrid } from '../../../src/modules/favorites/FavoritesGrid.js';
import { FAVORITES_GRID_OPTIONS } from '../../../src/modules/favorites/FavoritesGridOptions.js';
import { TILES_ATTRIBUTE } from '../../../src/shared/tabs/TabBarMarks.js';
import { GAP_ATTRIBUTE } from '../../../src/modules/favorites/GridDropZone.js';
import { MOVING_ATTRIBUTE } from '../../../src/modules/favorites/TileDrag.js';
import { SilentSink, silentNotices } from '../../loader/fakes.js';
import { MemoryStorage } from '../reopen/fakes.js';
import { FakeBookmarks, bookmarkTree, folder, link } from '../folders/fakes.js';
import { FakeNode, FakeTabs, selectors, tabBar, tabSlot } from './fakes.js';

const COLUMNS = '--vivarcdi-favorites-columns';
const TILE_URLS = ['https://one.example/', 'https://two.example/', 'https://three.example/'] as const;

const favoritesSelectors = new SelectorCatalog(
  {
    browser: '#browser',
    tabBar: '#tabs-tabbar-container',
    verticalTabBar: 'vertical',
    tabStrip: 'strip',
    pinnedTab: 'pinned',
    pinnedGroup: 'group',
    tabWrapper: 'wrapper',
    tabListHost: 'list',
    addressField: 'address',
    tabStripFrame: 'stripFrame',
  },
  'test',
);

class FakeObserver {
  public observe(): void {}

  public disconnect(): void {}
}

class FakeDocument {
  public elements: Record<string, FakeNode>;
  public listeners = new Map<string, unknown>();

  constructor(elements: Record<string, FakeNode>) {
    this.elements = elements;
  }

  public querySelector(selector: string): FakeNode | null {
    return this.elements[selector] ?? null;
  }

  public addEventListener(type: string, listener: unknown): void {
    this.listeners.set(type, listener);
  }

  public removeEventListener(type: string): void {
    this.listeners.delete(type);
  }
}

class Frames {
  public static pending = new Map<number, () => void>();
  static #next = 1;

  public static reset(): void {
    Frames.pending.clear();
    Frames.#next = 1;
  }

  public static schedule(run: () => void): number {
    const handle = Frames.#next;
    Frames.#next += 1;
    Frames.pending.set(handle, run);
    return handle;
  }

  public static cancel(handle: unknown): void {
    if (typeof handle === 'number') {
      Frames.pending.delete(handle);
    }
  }

  public static flush(): void {
    const runs = [...Frames.pending.values()];
    Frames.pending.clear();
    runs.forEach((run) => run());
  }
}

class GridNode extends FakeNode {
  public events = new Map<string, Array<(event: Event) => void>>();
  public classNames = new Set<string>();
  public classList = { contains: (name: string): boolean => this.classNames.has(name) };
  public textContent = '';
  public alt = '';
  public src = '';
  public override style = {
    setProperty: (name: string, value: string): Map<string, string> => this.properties.set(name, value),
    removeProperty: (name: string): boolean => this.properties.delete(name),
    getPropertyValue: (_name: string): string => '',
    getPropertyPriority: (_name: string): string => '',
  };

  public get parentElement(): GridNode | null {
    return this.parent instanceof GridNode ? this.parent : null;
  }

  public get nextElementSibling(): GridNode | null {
    const siblings = this.parent?.children ?? [];
    const next = siblings[siblings.indexOf(this) + 1];
    return next instanceof GridNode ? next : null;
  }

  public append(...nodes: GridNode[]): void {
    nodes.forEach((node) => {
      node.remove();
      node.parent = this;
      this.children.push(node);
    });
  }

  public replaceChildren(...nodes: GridNode[]): void {
    this.children.forEach((child) => {
      child.parent = null;
    });
    this.children = [];
    this.append(...nodes);
  }

  public remove(): void {
    const parent = this.parent;
    if (parent === null) {
      return;
    }
    parent.children = parent.children.filter((child) => child !== this);
    this.parent = null;
  }

  public before(node: GridNode): void {
    const parent = this.parent;
    if (parent === null) {
      return;
    }
    node.remove();
    node.parent = parent;
    parent.children.splice(parent.children.indexOf(this), 0, node);
  }

  public setAttribute(name: string, value: string): void {
    this.attributes.set(name, value);
  }

  public getAttribute(name: string): string | null {
    return this.attributes.get(name) ?? null;
  }

  public override matches(selector: string): boolean {
    const attribute = GridNode.#attributeOf(selector);
    if (attribute === null) {
      return super.matches(selector);
    }
    return this.hasAttribute(attribute.name) && (attribute.value === null || this.getAttribute(attribute.name) === attribute.value);
  }

  public override querySelector(selector: string): FakeNode | null {
    return this.querySelectorAll(selector)[0] ?? null;
  }

  public override querySelectorAll(selector: string): FakeNode[] {
    if (GridNode.#attributeOf(selector) === null) {
      return super.querySelectorAll(selector);
    }
    return this.children.flatMap((child) => [
      ...(child.matches(selector) ? [child] : []),
      ...(child instanceof GridNode ? child.querySelectorAll(selector) : []),
    ]);
  }

  public addEventListener(type: string, listener: (event: Event) => void, _options?: unknown): void {
    this.events.set(type, [...(this.events.get(type) ?? []), listener]);
  }

  public removeEventListener(type: string, listener: (event: Event) => void): void {
    this.events.set(type, (this.events.get(type) ?? []).filter((candidate) => candidate !== listener));
  }

  static #attributeOf(selector: string): { name: string; value: string | null } | null {
    const match = /^\[([^\]=]+)(?:="([^"]*)")?\]$/.exec(selector);
    const name = match?.[1];
    return name === undefined ? null : { name, value: match?.[2] ?? null };
  }
}

class GridDocument {
  public elements: Record<string, FakeNode>;
  public created: GridNode[] = [];
  public body = new GridNode();
  public defaultView = null;
  public listeners = new Map<string, Array<(event: Event) => void>>();

  constructor(elements: Record<string, FakeNode>) {
    this.elements = elements;
  }

  public createElement(_tagName: string): GridNode {
    const node = new GridNode();
    this.created.push(node);
    return node;
  }

  public querySelector(selector: string): FakeNode | null {
    return this.elements[selector] ?? null;
  }

  public querySelectorAll(_selector: string): GridNode[] {
    return [];
  }

  public addEventListener(type: string, listener: (event: Event) => void, _options?: unknown): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
  }

  public removeEventListener(type: string, listener: (event: Event) => void): void {
    this.listeners.set(type, (this.listeners.get(type) ?? []).filter((candidate) => candidate !== listener));
  }

  public dispatchEvent(_event: Event): boolean {
    return true;
  }
}

const globals = ['MutationObserver', 'ResizeObserver', 'requestAnimationFrame', 'cancelAnimationFrame'] as const;
let saved: Record<string, unknown> = {};

beforeEach(() => {
  Frames.reset();
  saved = Object.fromEntries(globals.map((name) => [name, Reflect.get(globalThis, name)]));
  Object.assign(globalThis, {
    MutationObserver: FakeObserver,
    ResizeObserver: FakeObserver,
    requestAnimationFrame: (run: () => void): number => Frames.schedule(run),
    cancelAnimationFrame: (handle: number): void => Frames.cancel(handle),
  });
});

afterEach(() => Object.assign(globalThis, saved));

interface ContextExtras {
  catalog?: SelectorCatalog;
  bookmarks?: unknown;
  bookmarkWriter?: unknown;
}

function contextOf(
  document: FakeDocument | GridDocument,
  tabs: unknown,
  extras: ContextExtras = {},
  sink: SilentSink = new SilentSink(),
): ModuleContext<FavoritesGridOptions> {
  return {
    document,
    selectors: extras.catalog ?? selectors,
    logger: new Logger('test', sink),
    options: FAVORITES_GRID_OPTIONS.defaults,
    tabs,
    bookmarks: extras.bookmarks,
    bookmarkWriter: extras.bookmarkWriter,
    storage: new MemoryStorage(),
    activeWorkspace: { current: null, onChange: (): (() => void) => () => undefined },
    notices: silentNotices(),
  } as unknown as ModuleContext<FavoritesGridOptions>;
}

function setUp(tabs: unknown): {
  context: ModuleContext<FavoritesGridOptions>;
  document: FakeDocument;
  strip: FakeNode;
  sink: SilentSink;
} {
  const { bar, strip } = tabBar({ slots: [tabSlot(1, { pinned: true }), tabSlot(2)] });
  const document = new FakeDocument({ '#browser': new FakeNode(), '#tabs-tabbar-container': bar });
  const sink = new SilentSink();
  return { context: contextOf(document, tabs, {}, sink), document, strip, sink };
}

function setUpFavorites(): { context: ModuleContext<FavoritesGridOptions>; document: GridDocument } {
  const { bar, strip } = tabBar();
  const list = new GridNode();
  const host = new GridNode();
  host.append(list);
  const browser = new GridNode();
  browser.classNames.add('tabs-left');
  const document = new GridDocument({ '#browser': browser, '#tabs-tabbar-container': bar, strip, list, stripFrame: new GridNode() });
  const children = TILE_URLS.map((url, index) => link(`f${index}`, `Tile ${index}`, url));
  const bookmarks = new FakeBookmarks(bookmarkTree([folder('f', 'Favorites', children)]));
  return {
    context: contextOf(document, new FakeTabs(), { catalog: favoritesSelectors, bookmarks, bookmarkWriter: { available: true } }),
    document,
  };
}

function favoritesGridOf(document: GridDocument): GridNode {
  const grid = document.created.find((node) => node.hasAttribute(TILES_ATTRIBUTE) && node.children.length === TILE_URLS.length);
  assert.ok(grid);
  return grid;
}

function gapOf(document: GridDocument, kind: 'add' | 'move'): GridNode {
  const gap = document.createElement('div');
  gap.attributes.set(GAP_ATTRIBUTE, kind);
  return gap;
}

test('start lays out the grid and stop removes it', async () => {
  const fakeTabs = new FakeTabs([{ id: 1, pinned: true }]);
  const { context, document, strip } = setUp(fakeTabs);
  const grid = new FavoritesGrid();
  await grid.start(context);
  assert.ok(strip.hasAttribute(GRID_ATTRIBUTE));
  assert.ok(strip.children[0]?.hasAttribute(FAVORITE_ATTRIBUTE));
  assert.ok(document.listeners.has('auxclick'));
  grid.stop();
  assert.equal(strip.hasAttribute(GRID_ATTRIBUTE), false);
  assert.equal(strip.children[0]?.hasAttribute(FAVORITE_ATTRIBUTE), false);
  assert.equal(document.listeners.size, 0);
});

test('reads the tiles again when the shown workspace changes, until it stops', async () => {
  const fakeTabs = new FakeTabs([{ id: 1, pinned: true }]);
  const listeners = new Set<() => void>();
  const { context } = setUpFavorites();
  const activeWorkspace = {
    current: null,
    onChange: (listener: () => void): (() => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
  let queries = 0;
  const query = fakeTabs.query.bind(fakeTabs);
  fakeTabs.query = (...info: Parameters<typeof query>): ReturnType<typeof query> => {
    queries += 1;
    return query(...info);
  };
  const grid = new FavoritesGrid();
  await grid.start({ ...context, tabs: fakeTabs, activeWorkspace } as unknown as ModuleContext<FavoritesGridOptions>);
  await new Promise((resolve) => setImmediate(resolve));
  const before = queries;
  assert.equal(listeners.size, 1);
  listeners.forEach((listener) => listener());
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(queries, before + 2, 'the Favorites and the pinned tiles read once each');
  grid.stop();
  assert.equal(listeners.size, 0);
});

test('without chrome.tabs the grid still works and middle click is left alone', async () => {
  const { context, document, strip, sink } = setUp({ available: false });
  await new FavoritesGrid().start(context);
  assert.ok(strip.children[0]?.hasAttribute(FAVORITE_ATTRIBUTE));
  assert.equal(document.listeners.has('auxclick'), false);
  assert.match((sink.lines[0] ?? []).join(' '), /chrome.tabs is missing/);
});

test('lays out the preview with the tile the drop will add', async () => {
  const { context, document } = setUpFavorites();
  const grid = new FavoritesGrid();
  await grid.start(context);
  const favorites = favoritesGridOf(document);
  favorites.append(gapOf(document, 'add'));
  Frames.flush();
  assert.equal(favorites.properties.get(COLUMNS), '2');
  grid.stop();
});

test('keeps the columns of the tiles when a tile is moved', async () => {
  const { context, document } = setUpFavorites();
  const grid = new FavoritesGrid();
  await grid.start(context);
  const favorites = favoritesGridOf(document);
  favorites.children[0]?.attributes.set(MOVING_ATTRIBUTE, '');
  favorites.append(gapOf(document, 'move'));
  Frames.flush();
  assert.equal(favorites.properties.get(COLUMNS), '3');
  grid.stop();
});
