import { TabDataWriter } from "../tabs/TabDataWriter.js";
import { TabData } from "../tabs/TabData.js";
class WorkspaceTabs {
  #tabs;
  #writer;
  #logger;
  /**
   * Opens tabs inside a chosen workspace, which `chrome.tabs.create` cannot do by itself.
   *
   * @param tabs Tabs API.
   * @param logger Logger for failures.
   */
  constructor(tabs, logger) {
    this.#tabs = tabs;
    this.#writer = TabDataWriter.of(tabs);
    this.#logger = logger;
  }
  /**
   * Opens an address in a new active tab, then writes the workspace and VivArcDi's own values into
   * its `vivExtData` in one write that reads the tab again. When they cannot be written, the tab stays where Vivaldi
   * put it.
   *
   * @param url The address to open, or null for Vivaldi's own new tab.
   * @param workspace The workspace id, or null to leave the tab where Vivaldi puts it.
   * @param own Values to store under VivArcDi's own key, such as the bookmark the tab stands for.
   * @param windowId The window that receives the tab; omitted, the current one.
   * @returns The new tab.
   */
  async open(url, workspace, own = {}, windowId) {
    const where = windowId === void 0 ? {} : { windowId };
    const created = await this.#tabs.create(url === null ? { ...where, active: true } : { url, ...where, active: true });
    await this.#store(created, workspace, own);
    return created;
  }
  /**
   * Opens an address in a new pinned tab that stays in the background and is not loaded: the
   * workspace and VivArcDi's own values are written first, then the tab is pinned, because Vivaldi 8.3
   * ignores `pinned` on a new tab, and discarded. When one of these steps fails, the tab is kept as it is.
   *
   * @param url The address to open.
   * @param workspace The workspace id, or null to leave the tab where Vivaldi puts it.
   * @param own Values to store under VivArcDi's own key, such as the own page of the tab.
   * @param windowId The window that receives the tab; omitted, the current one.
   * @returns The new tab.
   */
  async openPinned(url, workspace, own = {}, windowId) {
    const created = await this.#tabs.create({ url, active: false, ...windowId === void 0 ? {} : { windowId } });
    await this.#store(created, workspace, own);
    await this.#pin(created);
    await this.#discard(created);
    return created;
  }
  async #store(created, workspace, own) {
    if (workspace === null && Object.keys(own).length === 0 || created.id === void 0) {
      return;
    }
    try {
      const extra = workspace === null ? {} : { workspaceId: TabData.rawWorkspace(workspace) };
      await this.#writer.write(created.id, (tab) => TabData.withOwn(tab, own, extra));
    } catch (error) {
      this.#logger.warn("could not store the workspace and link of the new tab", error);
    }
  }
  async #pin(created) {
    if (created.id === void 0) {
      return;
    }
    try {
      await this.#tabs.update(created.id, { pinned: true });
    } catch (error) {
      this.#logger.warn("could not pin the new tab", error);
    }
  }
  async #discard(created) {
    if (created.id === void 0) {
      return;
    }
    try {
      await this.#tabs.discard(created.id);
    } catch (error) {
      this.#logger.warn("could not unload the new pinned tab", error);
    }
  }
}
export {
  WorkspaceTabs
};
