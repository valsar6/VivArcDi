import type { BrowserTabs } from '../../core/browser/BrowserTabs.js';
import { Logger } from '../../core/support/Logger.js';
import { TabDataWriter } from '../../core/tabs/TabDataWriter.js';
import { TabData } from '../../core/tabs/TabData.js';
import type { OwnTabChanges } from '../../core/tabs/TabData.js';
import type { ShownWorkspaceId } from '../../core/workspaces/ActiveWorkspace.js';
import type { Favorite } from './FavoritesFolder.js';

export interface LinkSnapshot {
  /** The active tab of the window, if any. */
  activeTab: chrome.tabs.Tab | null;
  /** The shown workspace as Vivaldi stores it in `workspaceId`; undefined outside workspaces. */
  workspaceId: unknown;
  /** The tab linked to each Favorite in the shown workspace, by bookmark id. */
  linked: Map<string, chrome.tabs.Tab>;
  /** Ids of every tab of the window linked to a Favorite, whatever its workspace. */
  linkedTabIds: Set<number>;
}

export type LinkedTabsApi = Pick<BrowserTabs, 'query' | 'get' | 'update'>;

export class LinkedTabs {
  #tabs: LinkedTabsApi;
  #shown: ShownWorkspaceId;
  #writer: TabDataWriter;
  #logger: Logger;

  /**
   * Knows which tabs are linked to which Favorite. The link is the bookmark id that
   * VivArcDi writes into the tab's `vivExtData`, so it survives restarts.
   *
   * @param tabs Tabs API.
   * @param shown The shown workspace.
   * @param logger Reports the links restored after a pin.
   */
  constructor(tabs: LinkedTabsApi, shown: ShownWorkspaceId, logger: Logger = new Logger('VivArcDi:favorite-links')) {
    this.#tabs = tabs;
    this.#shown = shown;
    this.#writer = TabDataWriter.of(tabs);
    this.#logger = logger;
  }

  /**
   * @returns The links of the current window, as seen from the shown workspace.
   */
  public async snapshot(): Promise<LinkSnapshot> {
    const tabs = await this.#tabs.query({ currentWindow: true });
    const activeTab = tabs.find((tab) => tab.active) ?? null;
    const workspace = this.#shown();
    const linked = new Map<string, chrome.tabs.Tab>();
    const linkedTabIds = new Set<number>();
    for (const tab of tabs) {
      const favoriteId = LinkedTabs.#favoriteIdOf(tab);
      if (favoriteId === undefined) {
        continue;
      }
      linkedTabIds.add(tab.id as number);
      if (TabData.of(tab) === workspace && LinkedTabs.#preferred(tab, linked.get(favoriteId))) {
        linked.set(favoriteId, tab);
      }
    }
    const workspaceId = workspace === null ? undefined : TabData.rawWorkspace(workspace);
    return { activeTab, workspaceId, linked, linkedTabIds };
  }

  static #favoriteIdOf(tab: chrome.tabs.Tab): string | undefined {
    return tab.id === undefined ? undefined : TabData.ownOf(tab).favoriteId;
  }

  /**
   * Links a tab to a Favorite and gives it the Favorite's address as its own page.
   *
   * @param tabId The tab.
   * @param favorite The Favorite.
   * @param workspaceId Raw workspace id to give the tab, or undefined to leave it.
   */
  public async link(tabId: number, favorite: Favorite, workspaceId: unknown): Promise<void> {
    await this.#writer.write(tabId, (tab) => this.#linked(tab, favorite, workspaceId));
  }

  /**
   * Reads a tab again after it became the pinned tab of a Favorite and writes the link once when
   * the pin dropped it, so the Favorite keeps its tab.
   *
   * @param tabId The tab.
   * @param favorite The Favorite.
   */
  public async verify(tabId: number, favorite: Favorite): Promise<void> {
    let repaired = false;
    try {
      await this.#writer.write(tabId, (tab) => {
        if (TabData.ownOf(tab).favoriteId === favorite.id) {
          return null;
        }
        repaired = true;
        return this.#linked(tab, favorite, undefined);
      });
    } catch (error) {
      this.#logger.error(`Could not restore the Favorite link of tab ${tabId} ("${favorite.title}")`, error);
      return;
    }
    if (repaired) {
      this.#logger.warn(`Restored the Favorite link of tab ${tabId} ("${favorite.title}")`);
    }
  }

  #linked(tab: chrome.tabs.Tab, favorite: Favorite, workspaceId: unknown): string {
    const extra = workspaceId === undefined ? {} : { workspaceId };
    return TabData.withOwn(tab, { favoriteId: favorite.id, pinnedUrl: favorite.url }, extra);
  }

  /**
   * Follows a change of the Favorites folder: tabs of removed Favorites are unlinked and show
   * again as pinned tabs, and tabs of a Favorite whose address changed take the new address
   * as their own page. Only the tabs of this window are changed.
   *
   * @param favorites The Favorites now in the folder.
   */
  public async sync(favorites: Favorite[]): Promise<void> {
    const byId = new Map(favorites.map((favorite) => [favorite.id, favorite]));
    const tabs = await this.#tabs.query({ currentWindow: true });
    for (const tab of tabs) {
      const { favoriteId, pinnedUrl } = TabData.ownOf(tab);
      if (favoriteId === undefined || tab.id === undefined) {
        continue;
      }
      const favorite = byId.get(favoriteId);
      if (favorite === undefined) {
        await this.#rewrite(tab.id, { favoriteId: undefined });
      } else if (favorite.url !== pinnedUrl) {
        await this.#rewrite(tab.id, { pinnedUrl: favorite.url });
      }
    }
  }

  async #rewrite(tabId: number, changes: OwnTabChanges): Promise<void> {
    await this.#writer.write(tabId, (tab) => TabData.withOwn(tab, changes));
  }

  static #preferred(candidate: chrome.tabs.Tab, current: chrome.tabs.Tab | undefined): boolean {
    return current === undefined || candidate.active || (candidate.lastAccessed ?? 0) > (current.lastAccessed ?? 0);
  }
}
