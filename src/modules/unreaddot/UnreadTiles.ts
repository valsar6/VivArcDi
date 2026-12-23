import { TabData } from '../../core/tabs/TabData.js';
import { UnloadedTabs } from '../../shared/tabs/UnloadedTabs.js';
import { UnreadRule } from './UnreadRule.js';

export interface UnreadSets {
  /** Ids of the bookmarks whose Favorite tile has an unread tab. */
  favorites: ReadonlySet<string>;
  /** Ids of the tabs whose pinned tile is unread. */
  pinned: ReadonlySet<string>;
}

export class UnreadTiles {
  /** The result when nothing is unread. */
  public static readonly none: UnreadSets = { favorites: new Set(), pinned: new Set() };

  /**
   * Finds the tiles that have something unread, from the tabs of the window. Only the tabs of the
   * workspace of the active tab count, and only loaded tabs.
   *
   * @param windowTabs The tabs of the window.
   * @param detection Vivaldi's preference for counts in titles; off gives no unread tile.
   * @returns The ids of the unread Favorite tiles and of the unread pinned tiles.
   */
  public static of(windowTabs: chrome.tabs.Tab[], detection: boolean): UnreadSets {
    const active = windowTabs.find((tab) => tab.active);
    if (!detection || active === undefined) {
      return UnreadTiles.none;
    }
    const workspace = TabData.of(active);
    const here = windowTabs.filter((tab) => tab.id !== undefined && TabData.of(tab) === workspace);
    return {
      favorites: new Set(UnreadTiles.#preferredByFavorite(here).filter(([, tab]) => UnreadTiles.#isUnread(tab)).map(([id]) => id)),
      pinned: new Set(here.filter(UnreadTiles.#isUnreadPinned).map((tab) => String(tab.id))),
    };
  }

  static #preferredByFavorite(tabs: chrome.tabs.Tab[]): Array<[string, chrome.tabs.Tab]> {
    const preferred = new Map<string, chrome.tabs.Tab>();
    for (const tab of tabs) {
      const favoriteId = TabData.ownOf(tab).favoriteId;
      if (favoriteId !== undefined && UnreadTiles.#preferred(tab, preferred.get(favoriteId))) {
        preferred.set(favoriteId, tab);
      }
    }
    return [...preferred];
  }

  static #preferred(candidate: chrome.tabs.Tab, current: chrome.tabs.Tab | undefined): boolean {
    return current === undefined || candidate.active || (candidate.lastAccessed ?? 0) > (current.lastAccessed ?? 0);
  }

  static #isUnread(tab: chrome.tabs.Tab): boolean {
    return !UnloadedTabs.isUnloaded(tab) && UnreadRule.matches(tab.title);
  }

  static #isUnreadPinned(tab: chrome.tabs.Tab): boolean {
    return tab.pinned && TabData.ownOf(tab).favoriteId === undefined && UnreadTiles.#isUnread(tab);
  }
}
