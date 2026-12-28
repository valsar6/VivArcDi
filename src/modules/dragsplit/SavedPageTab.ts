import type { BookmarkWriter } from '../../core/browser/bookmarks/BookmarkWriter.js';
import type { BrowserTabs } from '../../core/browser/BrowserTabs.js';
import type { Logger } from '../../core/support/Logger.js';
import { TabData } from '../../core/tabs/TabData.js';
import { TabDataWriter } from '../../core/tabs/TabDataWriter.js';
import { WorkspaceTabs } from '../../core/workspaces/WorkspaceTabs.js';
import { LinkedTab } from '../../shared/linkmenu/LinkedTab.js';

export interface SavedPage {
  readonly kind: 'link' | 'tile';
  /** Bookmark id of the link row, or of the Favorite. */
  readonly id: string;
}

export interface SavedPageDependencies {
  /** The tabs API. */
  tabs: Pick<BrowserTabs, 'query' | 'get' | 'create' | 'update' | 'discard'>;
  /** The workspace Vivaldi shows; null when it shows none. */
  shown: () => string | null;
  /** Reads the address of a link or Favorite. */
  bookmarks: Pick<BookmarkWriter, 'get'>;
  /** Reports what a write that fails leaves behind. */
  logger: Logger;
}

const isMoreRecent = (candidate: chrome.tabs.Tab, current: chrome.tabs.Tab | undefined): boolean =>
  current === undefined || candidate.active || (candidate.lastAccessed ?? 0) > (current.lastAccessed ?? 0);

export class SavedPageTab {
  #deps: SavedPageDependencies;
  #links: LinkedTab;
  #workspaceTabs: WorkspaceTabs;
  #writer: TabDataWriter;

  /**
   * Finds or opens the tab of a link of a folder or of a Favorites tile, the way a click would.
   *
   * @param dependencies What it reads and drives.
   */
  constructor(dependencies: SavedPageDependencies) {
    this.#deps = dependencies;
    this.#links = new LinkedTab(dependencies.tabs, dependencies.shown);
    this.#workspaceTabs = new WorkspaceTabs(dependencies.tabs, dependencies.logger);
    this.#writer = TabDataWriter.of(dependencies.tabs);
  }

  /**
   * @param page The link or tile.
   * @returns Its tab in the shown workspace; undefined when it has none.
   */
  public async find(page: SavedPage): Promise<chrome.tabs.Tab | undefined> {
    return page.kind === 'link' ? this.#links.of(page.id) : this.#tileTab(page.id);
  }

  /**
   * Opens the page in a new active tab and links it to its bookmark; a tile opens pinned.
   *
   * @param page The link or tile.
   * @returns The new tab.
   * @throws {Error} When the bookmark has no address or a tab cannot be made.
   */
  public async open(page: SavedPage): Promise<chrome.tabs.Tab> {
    const { url } = await this.#deps.bookmarks.get(page.id);
    if (url === undefined) {
      throw new Error('the page has no address');
    }
    return page.kind === 'link'
      ? this.#workspaceTabs.open(url, this.#deps.shown(), { bookmarkId: page.id })
      : this.#openTile(page.id, url);
  }

  async #tileTab(favoriteId: string): Promise<chrome.tabs.Tab | undefined> {
    const shown = this.#deps.shown();
    const tabs = await this.#deps.tabs.query({ currentWindow: true });
    let best: chrome.tabs.Tab | undefined;
    for (const candidate of tabs) {
      if (TabData.ownOf(candidate).favoriteId === favoriteId && TabData.of(candidate) === shown && isMoreRecent(candidate, best)) {
        best = candidate;
      }
    }
    return best;
  }

  async #openTile(favoriteId: string, url: string): Promise<chrome.tabs.Tab> {
    const created = await this.#deps.tabs.create({ url, active: true });
    if (created.id === undefined) {
      throw new Error('the new tab has no id');
    }
    await this.#deps.tabs.update(created.id, { pinned: true });
    const shown = this.#deps.shown();
    const extra = shown === null ? {} : { workspaceId: TabData.rawWorkspace(shown) };
    const link = (tab: chrome.tabs.Tab): string => TabData.withOwn(tab, { favoriteId, pinnedUrl: url }, extra);
    await this.#writer.write(created.id, link);
    await this.#writer.write(created.id, (tab) => (TabData.ownOf(tab).favoriteId === favoriteId ? null : link(tab)));
    return created;
  }
}
