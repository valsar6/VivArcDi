import { OwnPage } from "../../shared/tabs/OwnPage.js";
import { TabDataWriter } from "../../core/tabs/TabDataWriter.js";
import { TabData } from "../../core/tabs/TabData.js";
const WEB_URL = /^https?:\/\//i;
class SavedAddresses {
  #writer;
  /**
   * Keeps the own page of pinned tabs in their `vivExtData`, under VivArcDi's key, so it
   * follows the tab across restarts. Every write reads the tab again and leaves the other keys.
   *
   * @param tabs Tabs API.
   */
  constructor(tabs) {
    this.#writer = TabDataWriter.of(tabs);
  }
  /**
   * @param tab A tab.
   * @returns Whether the tab is pinned, shows a web page and has no own page yet.
   */
  static needsAddress(tab) {
    return tab.pinned && OwnPage.of(tab) === null && WEB_URL.test(tab.url ?? "");
  }
  /**
   * Saves the page a tab shows as its own page. A fresh read that finds the tab unpinned, or already
   * holding an own page, saves nothing: the first page wins.
   *
   * @param tabId The tab.
   * @param url The address to save.
   */
  async save(tabId, url) {
    await this.#writer.write(
      tabId,
      (tab) => tab.pinned === true && OwnPage.of(tab) === null ? TabData.withOwn(tab, { pinnedUrl: url }) : null
    );
  }
  /**
   * Forgets the own page of a tab and its link to a Favorite, so it is an ordinary tab again.
   * A fresh read that still finds the tab pinned keeps both: a stale unpin changes nothing.
   *
   * @param tabId The tab.
   */
  async forget(tabId) {
    await this.#writer.write(tabId, (tab) => {
      if (tab.pinned === true) {
        return null;
      }
      const { favoriteId, pinnedUrl } = TabData.ownOf(tab);
      const linked = favoriteId !== void 0 || pinnedUrl !== void 0;
      return linked ? TabData.withOwn(tab, { favoriteId: void 0, pinnedUrl: void 0 }) : null;
    });
  }
}
export {
  SavedAddresses
};
