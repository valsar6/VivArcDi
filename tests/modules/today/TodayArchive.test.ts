import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { ModuleContext } from '../../../src/core/boot/Module.js';
import { ModuleRegistry } from '../../../src/core/boot/ModuleRegistry.js';
import { BrowserRuntime } from '../../../src/core/browser/BrowserRuntime.js';
import { SelectorCatalog } from '../../../src/core/dom/SelectorCatalog.js';
import { ARCHIVE_STORAGE_KEY } from '../../../src/modules/today/ArchiveStore.js';
import { TodayArchive } from '../../../src/modules/today/TodayArchive.js';
import { TODAY_ARCHIVE_OPTIONS } from '../../../src/modules/today/TodayArchiveOptions.js';
import type { TodayArchiveOptions } from '../../../src/modules/today/TodayArchiveOptions.js';
import { LibraryEntries, MENU_ITEM_ATTRIBUTE } from '../../../src/shared/library/LibraryEntries.js';
import { asDocument } from '../../core/dom.js';
import type { DomNode } from '../../core/dom.js';
import { FakeLoader, silentNotices } from '../../loader/fakes.js';
import { immediateFrames } from '../folders/fakes.js';
import type { FolderTab } from '../folders/fakes.js';
import { event } from '../pinned/fakes.js';
import { MemoryStorage, silentLogger } from '../reopen/fakes.js';
import { HOUR, ManualTimer, NOW, TodayDocument, TodayTabs, stamped } from './fakes.js';

const settle = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

const selectors = new SelectorCatalog(
  { browser: '#browser', tabBar: '#bar', tabsContainer: '#tabs-container', webviewContainer: '#webviews', tabWebview: 'webview' },
  'test',
);

function context(tabs: TodayTabs, storage: MemoryStorage, dom: TodayDocument, options: Partial<TodayArchiveOptions> = {}): ModuleContext<TodayArchiveOptions> {
  return {
    document: asDocument(dom),
    selectors,
    logger: silentLogger(),
    options: { ...TODAY_ARCHIVE_OPTIONS.defaults, ...options },
    tabs,
    storage,
    runtime: new BrowserRuntime(undefined),
    payload: new FakeLoader({ 'page/archive-keys.js': 'code' }),
    notices: silentNotices(),
  } as unknown as ModuleContext<TodayArchiveOptions>;
}

function headless(): TodayDocument {
  const dom = new TodayDocument();
  dom.querySelector = (): null => null;
  return dom;
}

const TABS = (): FolderTab[] => [
  { id: 1, active: true, url: 'https://active.example/' },
  { id: 2, url: 'https://left.example/', title: 'Left before the restart', vivExtData: stamped(NOW - 13 * HOUR) },
];

test('counts inactivity across restarts', async () => {
  const tabs = new TodayTabs(TABS());
  const storage = new MemoryStorage();
  const timer = new ManualTimer();
  const module = new TodayArchive({ now: (): number => NOW, repeat: timer.repeat });
  await module.start(context(tabs, storage, headless()));
  assert.deepEqual(tabs.removedIds(), []);
  timer.tick();
  await settle();
  assert.deepEqual(tabs.removedIds(), [2]);
  assert.match(storage.getItem(ARCHIVE_STORAGE_KEY) ?? '', /Left before the restart/);
  module.stop();
});

test('disabled module closes nothing', async () => {
  const tabs = new TodayTabs(TABS());
  const { modules } = new ModuleRegistry().register(TodayArchive).createEnabled({ 'today-archive': { enabled: false } });
  assert.equal(modules.length, 0);
  const timer = new ManualTimer();
  const module = new TodayArchive({ now: (): number => NOW, repeat: timer.repeat });
  await module.start(context(tabs, new MemoryStorage(), headless(), { archiveAfterHours: 1 }));
  module.stop();
  timer.tick();
  await settle();
  assert.deepEqual(tabs.removedIds(), []);
  assert.equal(timer.jobs.size, 0);
  assert.equal(tabs.listenerCount(), 0);
});

test('archiveAfterHours below one hour falls back to the default', async () => {
  const tabs = new TodayTabs([{ id: 1, active: true, url: 'https://active.example/' }, { id: 2, url: 'https://a.example/', vivExtData: stamped(NOW - 6 * HOUR) }]);
  const warnings: string[] = [];
  const checked = TODAY_ARCHIVE_OPTIONS.check({ archiveAfterHours: 0 }, { warn: (message: string): void => void warnings.push(message) });
  assert.equal(warnings.length, 1);
  const timer = new ManualTimer();
  const module = new TodayArchive({ now: (): number => NOW, repeat: timer.repeat });
  await module.start(context(tabs, new MemoryStorage(), headless(), checked ?? {}));
  timer.tick();
  await settle();
  assert.deepEqual(tabs.removedIds(), []);
  module.stop();
});

test('Cmd/Ctrl+Shift+A toggles the panel and stop removes everything', async () => {
  const original = globalThis.MutationObserver;
  globalThis.MutationObserver = class {
    public observe(): void {}
    public disconnect(): void {}
  } as unknown as typeof MutationObserver;
  try {
    const dom = new TodayDocument();
    const bar = dom.list as DomNode & { getBoundingClientRect?: () => DOMRect };
    bar.getBoundingClientRect = (): DOMRect => ({ top: 0, left: 0, right: 240, bottom: 800 }) as DOMRect;
    const elements = new Map<string, DomNode>([
      ['#browser', dom.parent],
      ['#bar', dom.list],
      ['#tabs-container', dom.list],
    ]);
    dom.querySelector = ((selector: string): DomNode | null => elements.get(selector) ?? null) as typeof dom.querySelector;
    const module = new TodayArchive({ now: (): number => NOW, repeat: new ManualTimer().repeat, frames: immediateFrames });
    await module.start(context(new TodayTabs(TABS()), new MemoryStorage(), dom));
    assert.ok(dom.list.children.some((child) => child.hasAttribute('data-vivarcdi-archive-footer')));
    const press = (): void => dom.listeners.get('keydown')?.forEach((listener) => listener(event('keydown', { key: 'A', metaKey: true, shiftKey: true }) as unknown as Event));
    press();
    assert.ok(dom.panel());
    press();
    assert.equal(dom.panel(), undefined);
    press();
    module.stop();
    assert.equal(dom.panel(), undefined);
    assert.equal([...dom.listeners.values()].flat().length, 0);
    assert.ok(!dom.list.children.some((child) => child.hasAttribute('data-vivarcdi-archive-footer')));
  } finally {
    globalThis.MutationObserver = original;
  }
});

async function pressClear(tabs: TodayTabs, storage: MemoryStorage, modifier: 'metaKey' | 'ctrlKey'): Promise<void> {
  const original = globalThis.MutationObserver;
  globalThis.MutationObserver = class {
    public observe(): void {}
    public disconnect(): void {}
  } as unknown as typeof MutationObserver;
  try {
    const dom = new TodayDocument();
    const elements = new Map<string, DomNode>([
      ['#browser', dom.parent],
      ['#bar', dom.list],
      ['#tabs-container', dom.list],
    ]);
    dom.querySelector = ((selector: string): DomNode | null => elements.get(selector) ?? null) as typeof dom.querySelector;
    const module = new TodayArchive({ now: (): number => NOW, repeat: new ManualTimer().repeat, frames: immediateFrames });
    await module.start(context(tabs, storage, dom));
    const keydown = event('keydown', { key: 'K', [modifier]: true, shiftKey: true }) as unknown as Event;
    dom.listeners.get('keydown')?.forEach((listener) => listener(keydown));
    await settle();
    module.stop();
  } finally {
    globalThis.MutationObserver = original;
  }
}

test('clears the Today tabs on the Clear shortcut', async () => {
  for (const modifier of ['metaKey', 'ctrlKey'] as const) {
    const tabs = new TodayTabs(TABS());
    const storage = new MemoryStorage();
    await pressClear(tabs, storage, modifier);
    assert.deepEqual(tabs.removedIds(), [1, 2]);
    assert.equal(tabs.calls.filter(([name]) => name === 'create').length, 1);
    assert.match(storage.getItem(ARCHIVE_STORAGE_KEY) ?? '', /Left before the restart/);
  }
});

test('does nothing on the Clear shortcut without Today tabs', async () => {
  const tabs = new TodayTabs([{ id: 1, active: true, pinned: true, url: 'https://active.example/' }, { id: 2, pinned: true, url: 'https://pinned.example/' }]);
  const storage = new MemoryStorage();
  await pressClear(tabs, storage, 'metaKey');
  assert.deepEqual(tabs.removedIds(), []);
  assert.equal(storage.getItem(ARCHIVE_STORAGE_KEY), null);
});

async function withLibrary(run: (dom: TodayDocument, library: LibraryEntries, module: TodayArchive) => void): Promise<void> {
  const original = globalThis.MutationObserver;
  globalThis.MutationObserver = class {
    public observe(): void {}
    public disconnect(): void {}
  } as unknown as typeof MutationObserver;
  try {
    const dom = new TodayDocument();
    const bar = dom.list as DomNode & { getBoundingClientRect?: () => DOMRect };
    bar.getBoundingClientRect = (): DOMRect => ({ top: 0, left: 0, right: 240, bottom: 800 }) as DOMRect;
    const elements = new Map<string, DomNode>([
      ['#browser', dom.parent],
      ['#bar', dom.list],
      ['#tabs-container', dom.list],
    ]);
    dom.querySelector = ((selector: string): DomNode | null => elements.get(selector) ?? null) as typeof dom.querySelector;
    const module = new TodayArchive({ now: (): number => NOW, repeat: new ManualTimer().repeat, frames: immediateFrames });
    await module.start(context(new TodayTabs(TABS()), new MemoryStorage(), dom));
    run(dom, LibraryEntries.of(asDocument(dom)), module);
    module.stop();
  } finally {
    globalThis.MutationObserver = original;
  }
}

const hasFooter = (dom: TodayDocument): boolean => dom.list.children.some((child) => child.hasAttribute('data-vivarcdi-archive-footer'));

test('the archive shortcut still opens the archive', async () => {
  await withLibrary((dom, library) => {
    library.setHosted(true);
    assert.equal(hasFooter(dom), false);
    dom.listeners.get('keydown')?.forEach((listener) => listener(event('keydown', { key: 'A', metaKey: true, shiftKey: true }) as unknown as Event));
    assert.ok(dom.panel());
    library.setHosted(false);
  });
});

test('offers the archive to the library and takes its footer back when the library goes', async () => {
  let after: LibraryEntries | null = null;
  await withLibrary((dom, library) => {
    after = library;
    library.setHosted(true);
    let closed = 0;
    const item = library.get('archive')?.render(() => void (closed += 1)) as unknown as DomNode;
    assert.equal(item.getAttribute(MENU_ITEM_ATTRIBUTE), 'archive');
    assert.equal(item.getAttribute('role'), 'menuitem');
    assert.equal(item.children.at(-1)?.textContent, 'Archive');
    item.click();
    assert.equal(closed, 1);
    assert.ok(dom.panel());
    library.setHosted(false);
    assert.equal(hasFooter(dom), true);
  });
  assert.equal((after as LibraryEntries | null)?.get('archive'), undefined);
});
