import type { BookmarkWriter } from '../../../src/core/browser/bookmarks/BookmarkWriter.js';
import type { BrowserTabs } from '../../../src/core/browser/BrowserTabs.js';
import { Logger } from '../../../src/core/support/Logger.js';
import { SavedPageTab } from '../../../src/modules/dragsplit/SavedPageTab.js';
import { SplitDrop } from '../../../src/modules/dragsplit/SplitDrop.js';
import { SplitState } from '../../../src/modules/dragsplit/SplitState.js';
import { TabTiler } from '../../../src/shared/tabs/TabTiler.js';
import { SilentSink } from '../../loader/fakes.js';

type Listener = (event: Event) => void;

export class FakeNode {
  public children: FakeNode[] = [];
  public parent: FakeNode | null = null;
  public attributes = new Map<string, string>();
  public properties = new Map<string, string>();
  public listeners = new Map<string, Set<Listener>>();
  public attributeWrites = 0;
  public ownerDocument: FakeDocument | null = null;
  public rectangle = { left: 0, top: 0, width: 0, height: 0 };
  public style = {
    setProperty: (name: string, value: string): Map<string, string> => this.properties.set(name, value),
  };

  public append(...nodes: FakeNode[]): void {
    nodes.forEach((node) => {
      node.parent = this;
      this.children.push(node);
    });
  }

  public remove(): void {
    if (this.parent) {
      this.parent.children = this.parent.children.filter((child) => child !== this);
      this.parent = null;
    }
  }

  public setAttribute(name: string, value: string): void {
    this.attributeWrites += 1;
    this.attributes.set(name, value);
  }

  public removeAttribute(name: string): void {
    this.attributeWrites += 1;
    this.attributes.delete(name);
  }

  public toggleAttribute(name: string, force: boolean): void {
    this.attributeWrites += 1;
    if (force) {
      this.attributes.set(name, '');
    } else {
      this.attributes.delete(name);
    }
  }

  public focus(): void {
    if (this.ownerDocument) {
      this.ownerDocument.activeElement = this;
    }
  }

  public getBoundingClientRect(): FakeNode['rectangle'] {
    return { ...this.rectangle };
  }

  public addEventListener(type: string, listener: Listener): void {
    const set = this.listeners.get(type) ?? new Set<Listener>();
    set.add(listener);
    this.listeners.set(type, set);
  }

  public removeEventListener(type: string, listener: Listener): void {
    this.listeners.get(type)?.delete(listener);
  }

  public listenerCount(): number {
    return [...this.listeners.values()].reduce((sum, set) => sum + set.size, 0);
  }

  public dispatch(type: string, init: Record<string, unknown> = {}): void {
    [...(this.listeners.get(type) ?? [])].forEach((listener) => listener(init as unknown as Event));
  }
}

export class FakeDocument extends FakeNode {
  public container: FakeNode | null = null;
  public activeElement: FakeNode | null = null;
  public defaultView: FakeNode | null = new FakeNode();

  public createElement(): FakeNode {
    const node = new FakeNode();
    node.ownerDocument = this;
    return node;
  }

  public querySelector(): FakeNode | null {
    return this.container;
  }
}

export class ManualFrames {
  public queue: Array<() => void> = [];
  public timing = {
    schedule: (run: () => void): number => this.queue.push(run),
    cancel: (handle: unknown): void => {
      this.queue[(handle as number) - 1] = (): void => undefined;
    },
  };

  public flush(): void {
    const queue = this.queue;
    this.queue = [];
    queue.forEach((run) => run());
  }
}

export interface TabInit {
  active?: boolean;
  workspaceId?: number | string;
  bookmarkId?: string;
  favoriteId?: string;
  tiling?: { id: string; index: number; layout: 'row' | 'column' };
  lastAccessed?: number;
  url?: string;
  title?: string;
}

function dataFor(init: TabInit): Record<string, unknown> {
  const own = { bookmarkId: init.bookmarkId, favoriteId: init.favoriteId };
  const data: Record<string, unknown> = {
    workspaceId: init.workspaceId,
    tiling: init.tiling === undefined ? undefined : { ...init.tiling, type: 'selection' },
    vivarcdi: init.bookmarkId === undefined && init.favoriteId === undefined ? undefined : own,
  };
  return data;
}

export function tab(id: number, init: TabInit = {}): chrome.tabs.Tab {
  return {
    id,
    active: init.active ?? false,
    pinned: false,
    windowId: 1,
    lastAccessed: init.lastAccessed,
    url: init.url,
    title: init.title,
    vivExtData: JSON.stringify(dataFor(init)),
  } as unknown as chrome.tabs.Tab;
}

export function dataOf(found: chrome.tabs.Tab | undefined): Record<string, unknown> {
  return JSON.parse((found as unknown as { vivExtData: string }).vivExtData) as Record<string, unknown>;
}

export function tilingOf(found: chrome.tabs.Tab | undefined): { id: string; index: number; layout: string } | null {
  return (dataOf(found)['tiling'] ?? null) as { id: string; index: number; layout: string } | null;
}

export class FakeWindowTabs {
  public tabs: chrome.tabs.Tab[];
  public readonly calls: string[] = [];
  public readonly creates: chrome.tabs.CreateProperties[] = [];
  public fails: (method: string, tabId: number) => boolean = () => false;
  public losesNextLinkWrite = false;
  public available = true;
  #next = 100;

  constructor(tabs: chrome.tabs.Tab[]) {
    this.tabs = tabs;
  }

  public find(id: number): chrome.tabs.Tab | undefined {
    return this.tabs.find((candidate) => candidate.id === id);
  }

  public async query(): Promise<chrome.tabs.Tab[]> {
    this.calls.push('query');
    return this.tabs.map((candidate) => ({ ...candidate }));
  }

  public async get(id: number): Promise<chrome.tabs.Tab> {
    return { ...this.#existing(id) };
  }

  public async create(properties: chrome.tabs.CreateProperties): Promise<chrome.tabs.Tab> {
    this.calls.push('create');
    this.creates.push(properties);
    if (this.fails('create', 0)) {
      throw new Error('create failed');
    }
    this.tabs.forEach((candidate) => {
      candidate.active = false;
    });
    const created = tab(this.#next, { active: true, ...(properties.url === undefined ? {} : { url: properties.url }) });
    this.#next += 1;
    this.tabs.push(created);
    return { ...created };
  }

  public async update(id: number, properties: Record<string, unknown>): Promise<chrome.tabs.Tab> {
    this.calls.push(`update ${id} ${Object.keys(properties).join(',')}`);
    if (this.fails('update', id)) {
      throw new Error('update failed');
    }
    const target = this.#existing(id);
    if (typeof properties['pinned'] === 'boolean') {
      target.pinned = properties['pinned'];
    }
    if (typeof properties['vivExtData'] === 'string') {
      (target as unknown as { vivExtData: string }).vivExtData = this.#stored(properties['vivExtData']);
    }
    return { ...target };
  }

  public async activate(id: number): Promise<chrome.tabs.Tab> {
    this.calls.push(`activate ${id}`);
    if (this.fails('activate', id)) {
      throw new Error('activate failed');
    }
    this.tabs.forEach((candidate) => {
      candidate.active = candidate.id === id;
    });
    return { ...this.#existing(id) };
  }

  public async discard(id: number): Promise<chrome.tabs.Tab> {
    return { ...this.#existing(id) };
  }

  #stored(text: string): string {
    if (!this.losesNextLinkWrite || !text.includes('"vivarcdi"')) {
      return text;
    }
    this.losesNextLinkWrite = false;
    const data = JSON.parse(text) as Record<string, unknown>;
    delete data['vivarcdi'];
    return JSON.stringify(data);
  }

  #existing(id: number): chrome.tabs.Tab {
    const found = this.find(id);
    if (found === undefined) {
      throw new Error(`no tab ${id}`);
    }
    return found;
  }
}

export function bookmarkAt(url: string | null): BookmarkWriter['get'] {
  return async (): ReturnType<BookmarkWriter['get']> =>
    ({ id: 'x', title: '', ...(url === null ? {} : { url }) });
}

export const ADDRESS = 'https://secret.example/private-path';

export interface DropStack {
  fake: FakeWindowTabs;
  sink: SilentSink;
  notices: Array<[string, string | undefined]>;
  state: SplitState;
  drop: SplitDrop;
}

export function dropStack(tabs: chrome.tabs.Tab[], windowData?: string): DropStack {
  const fake = new FakeWindowTabs(tabs);
  const api = fake as unknown as BrowserTabs;
  const sink = new SilentSink();
  const logger = new Logger('test', sink);
  const notices: DropStack['notices'] = [];
  const saved = new SavedPageTab({ tabs: api, shown: (): string | null => null, bookmarks: { get: bookmarkAt(ADDRESS) }, logger });
  const state = new SplitState({ tabs: api, runtime: { currentWindowData: async (): Promise<string | undefined> => windowData }, saved });
  const drop = new SplitDrop({
    state,
    saved,
    tiler: new TabTiler(api, () => 'new-group'),
    tabs: api,
    notices: { show: (text: string, kind?: string): number => notices.push([text, kind]) },
    logger,
  });
  return { fake, sink, notices, state, drop };
}
