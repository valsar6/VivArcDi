import { TabData } from "../../core/tabs/TabData.js";
import { TabDataWriter } from "../../core/tabs/TabDataWriter.js";
import { WorkspaceTabs } from "../../core/workspaces/WorkspaceTabs.js";
import { LinkedTab } from "../../shared/linkmenu/LinkedTab.js";
const isMoreRecent = (candidate, current) => current === void 0 || candidate.active || (candidate.lastAccessed ?? 0) > (current.lastAccessed ?? 0);
class SavedPageTab {
  #deps;
  #links;
  #workspaceTabs;
  #writer;
  /**
   * Finds or opens the tab of a link of a folder or of a Favorites tile, the way a click would.
   *
   * @param dependencies What it reads and drives.
   */
  constructor(dependencies) {
    this.#deps = dependencies;
    this.#links = new LinkedTab(dependencies.tabs, dependencies.shown);
    this.#workspaceTabs = new WorkspaceTabs(dependencies.tabs, dependencies.logger);
    this.#writer = TabDataWriter.of(dependencies.tabs);
  }
  /**
   * @param page The link or tile.
   * @returns Its tab in the shown workspace; undefined when it has none.
   */
  async find(page) {
    return page.kind === "link" ? this.#links.of(page.id) : this.#tileTab(page.id);
  }
  /**
   * Opens the page in a new active tab and links it to its bookmark; a tile opens pinned.
   *
   * @param page The link or tile.
   * @returns The new tab.
   * @throws {Error} When the bookmark has no address or a tab cannot be made.
   */
  async open(page) {
    const { url } = await this.#deps.bookmarks.get(page.id);
    if (url === void 0) {
      throw new Error("the page has no address");
    }
    return page.kind === "link" ? this.#workspaceTabs.open(url, this.#deps.shown(), { bookmarkId: page.id }) : this.#openTile(page.id, url);
  }
  async #tileTab(favoriteId) {
    const shown = this.#deps.shown();
    const tabs = await this.#deps.tabs.query({ currentWindow: true });
    let best;
    for (const candidate of tabs) {
      if (TabData.ownOf(candidate).favoriteId === favoriteId && TabData.of(candidate) === shown && isMoreRecent(candidate, best)) {
        best = candidate;
      }
    }
    return best;
  }
  async #openTile(favoriteId, url) {
    const created = await this.#deps.tabs.create({ url, active: true });
    if (created.id === void 0) {
      throw new Error("the new tab has no id");
    }
    await this.#deps.tabs.update(created.id, { pinned: true });
    const shown = this.#deps.shown();
    const extra = shown === null ? {} : { workspaceId: TabData.rawWorkspace(shown) };
    const link = (tab) => TabData.withOwn(tab, { favoriteId, pinnedUrl: url }, extra);
    await this.#writer.write(created.id, link);
    await this.#writer.write(created.id, (tab) => TabData.ownOf(tab).favoriteId === favoriteId ? null : link(tab));
    return created;
  }
}
export {
  SavedPageTab
};
