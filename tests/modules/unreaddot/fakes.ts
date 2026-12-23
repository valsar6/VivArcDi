import type { TabActivatedListener, TabCreatedListener, TabRemovedListener, TabUpdateListener } from '../../../src/core/browser/BrowserTabs.js';
import { DomDocument, DomNode } from '../../core/dom.js';
import { TILE_ATTRIBUTE, TILES_ATTRIBUTE, TILE_SOURCE_ATTRIBUTE } from '../../../src/shared/tabs/TabBarMarks.js';

export const UNREAD_TITLE = '(3) Home / X';
export const WORKSPACE = 1;

const attributesOf = (selector: string): string[] => selector.split(',').map((part) => part.trim().slice(1, -1));

export class TileNode extends DomNode {
  public override querySelector(selector = ''): TileNode | null {
    return this.#matching(selector)[0] ?? null;
  }

  public querySelectorAll(selector: string): TileNode[] {
    return this.#matching(selector);
  }

  #matching(selector: string): TileNode[] {
    const names = attributesOf(selector);
    return (this.descendants() as TileNode[]).filter((node) => names.some((name) => node.hasAttribute(name)));
  }
}

/** The window with its browser element, where grids of tiles are drawn and drawn again. */
export class TilesDocument extends DomDocument {
  public browser = new TileNode('div', this);
  public body = new DomNode('body', this);

  constructor() {
    super();
    this.browserElement = this.browser;
  }

  public addGrid(source?: string): TileNode {
    const grid = new TileNode('div', this);
    grid.setAttribute(TILES_ATTRIBUTE, '');
    if (source !== undefined) {
      grid.setAttribute(TILE_SOURCE_ATTRIBUTE, source);
    }
    this.browser.append(grid);
    return grid;
  }

  public addPlain(): TileNode {
    const node = new TileNode('div', this);
    this.browser.append(node);
    return node;
  }

  public drawTiles(grid: TileNode, ids: string[]): TileNode[] {
    const tiles = ids.map((id) => {
      const tile = new TileNode('div', this);
      tile.setAttribute(TILE_ATTRIBUTE, id);
      return tile;
    });
    grid.replaceChildren(...tiles);
    return tiles;
  }

  public querySelectorAll(selector: string): TileNode[] {
    return this.browser.querySelectorAll(selector);
  }
}

export const asDocument = (document: TilesDocument): Document => document as unknown as Document;

export interface FakeRecord {
  target: unknown;
  addedNodes: unknown[];
}

export class FakeObserver {
  public static all: FakeObserver[] = [];
  public disconnected = false;
  public target: unknown = null;

  constructor(public callback: (records: FakeRecord[]) => void) {
    FakeObserver.all.push(this);
  }

  public observe(target: unknown): void {
    this.target = target;
  }

  public disconnect(): void {
    this.disconnected = true;
  }

  public static fire(records: FakeRecord[]): void {
    FakeObserver.all.filter((observer) => !observer.disconnected).forEach((observer) => observer.callback(records));
  }
}

export function installObserver(): () => void {
  const globals = globalThis as unknown as Record<string, unknown>;
  const original = globals['MutationObserver'];
  FakeObserver.all = [];
  globals['MutationObserver'] = FakeObserver;
  return () => {
    globals['MutationObserver'] = original;
  };
}

type TabEventName = 'onUpdated' | 'onActivated' | 'onRemoved' | 'onCreated';

export class FakeTabs {
  public available = true;
  public queries = 0;
  public missing = new Set<TabEventName>();
  public failing = false;
  public updated = new Set<TabUpdateListener>();
  public activated = new Set<TabActivatedListener>();
  public removed = new Set<TabRemovedListener>();
  public created = new Set<TabCreatedListener>();

  constructor(public tabs: chrome.tabs.Tab[]) {}

  public query(): Promise<chrome.tabs.Tab[]> {
    this.queries += 1;
    return this.failing ? Promise.reject(new Error('query failed')) : Promise.resolve(this.tabs);
  }

  public onUpdated = (listener: TabUpdateListener): (() => void) => this.#add('onUpdated', this.updated, listener);
  public onActivated = (listener: TabActivatedListener): (() => void) => this.#add('onActivated', this.activated, listener);
  public onRemoved = (listener: TabRemovedListener): (() => void) => this.#add('onRemoved', this.removed, listener);
  public onCreated = (listener: TabCreatedListener): (() => void) => this.#add('onCreated', this.created, listener);

  public listenerCount(): number {
    return this.updated.size + this.activated.size + this.removed.size + this.created.size;
  }

  public retitle(id: number, title: string): void {
    const tab = this.tabs.find((candidate) => candidate.id === id) as chrome.tabs.Tab;
    tab.title = title;
    this.updated.forEach((listener) => listener(id, { title }, tab));
  }

  #add<L>(name: TabEventName, listeners: Set<L>, listener: L): () => void {
    if (this.missing.has(name)) {
      throw new Error(`chrome.tabs.${name} is not available`);
    }
    listeners.add(listener);
    return () => void listeners.delete(listener);
  }
}

export function tab(id: number, fields: Partial<chrome.tabs.Tab> = {}, favoriteId?: string, workspace = WORKSPACE): chrome.tabs.Tab {
  const own = favoriteId === undefined ? {} : { vivarcdi: { favoriteId } };
  return { id, title: 'Home', active: false, pinned: false, vivExtData: JSON.stringify({ workspaceId: workspace, ...own }), ...fields } as chrome.tabs.Tab;
}
