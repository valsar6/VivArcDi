import { TabData } from "../../core/tabs/TabData.js";
import { UnloadedTabs } from "../../shared/tabs/UnloadedTabs.js";
import { UnreadRule } from "./UnreadRule.js";
class UnreadTiles {
  /** The result when nothing is unread. */
  static none = { favorites: /* @__PURE__ */ new Set(), pinned: /* @__PURE__ */ new Set() };
  /**
   * Finds the tiles that have something unread, from the tabs of the window. Only the tabs of the
   * workspace of the active tab count, and only loaded tabs.
   *
   * @param windowTabs The tabs of the window.
   * @param detection Vivaldi's preference for counts in titles; off gives no unread tile.
   * @returns The ids of the unread Favorite tiles and of the unread pinned tiles.
   */
  static of(windowTabs, detection) {
    const active = windowTabs.find((tab) => tab.active);
    if (!detection || active === void 0) {
      return UnreadTiles.none;
    }
    const workspace = TabData.of(active);
    const here = windowTabs.filter((tab) => tab.id !== void 0 && TabData.of(tab) === workspace);
    return {
      favorites: new Set(UnreadTiles.#preferredByFavorite(here).filter(([, tab]) => UnreadTiles.#isUnread(tab)).map(([id]) => id)),
      pinned: new Set(here.filter(UnreadTiles.#isUnreadPinned).map((tab) => String(tab.id)))
    };
  }
  static #preferredByFavorite(tabs) {
    const preferred = /* @__PURE__ */ new Map();
    for (const tab of tabs) {
      const favoriteId = TabData.ownOf(tab).favoriteId;
      if (favoriteId !== void 0 && UnreadTiles.#preferred(tab, preferred.get(favoriteId))) {
        preferred.set(favoriteId, tab);
      }
    }
    return [...preferred];
  }
  static #preferred(candidate, current) {
    return current === void 0 || candidate.active || (candidate.lastAccessed ?? 0) > (current.lastAccessed ?? 0);
  }
  static #isUnread(tab) {
    return !UnloadedTabs.isUnloaded(tab) && UnreadRule.matches(tab.title);
  }
  static #isUnreadPinned(tab) {
    return tab.pinned && TabData.ownOf(tab).favoriteId === void 0 && UnreadTiles.#isUnread(tab);
  }
}
export {
  UnreadTiles
};
