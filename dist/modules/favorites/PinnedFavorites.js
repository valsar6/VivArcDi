import { LabelKeys } from "../../core/browser/LinkLabels.js";
import { SerialTask } from "../../core/support/SerialTask.js";
import { TOP_PLACE, TabBarAnchor } from "../../core/dom/TabBarAnchor.js";
import { TabData } from "../../core/tabs/TabData.js";
import { TabUnloader } from "../../core/tabs/TabUnloader.js";
import { OwnPage } from "../../shared/tabs/OwnPage.js";
import { PINNED_TILE_SOURCE, TILE_SOURCE_ATTRIBUTE } from "../../shared/tabs/TabBarMarks.js";
import { GRID_ORDER } from "./BookmarkFavorites.js";
import { FavoriteLabels } from "./FavoriteLabels.js";
import { FavoritesView } from "./FavoritesView.js";
import { PinnedTileMinus } from "./PinnedTileMinus.js";
import { TabChanges } from "./TabChanges.js";
import { UnloadedTabs } from "../../shared/tabs/UnloadedTabs.js";
const HIDDEN_OWNER = "pinned-favorites";
const PINNED_GRID_ORDER = GRID_ORDER + 1;
class PinnedFavorites {
  #deps;
  #view;
  #tileMinus;
  #anchor;
  #changes;
  #task;
  #tabIds = [];
  #tiles = [];
  #stopLabels = null;
  #detach = null;
  /**
   * The pinned tabs of the shown workspace that no Favorite of the bookmark folder stands for,
   * drawn as tiles under the Favorites, or as the only tiles when the folder is missing or has no
   * links. Each pinned tab becomes a tile and its slot in Vivaldi's tab list is hidden, so
   * Vivaldi's own group of pinned tabs never shows; a click on a tile activates that tab.
   *
   * @param dependencies Everything it collaborates with.
   */
  constructor(dependencies) {
    const { document, selectors, tabs, logger } = dependencies;
    this.#deps = dependencies;
    this.#view = new FavoritesView(
      document,
      {
        open: (favorite) => void this.#open(Number(favorite.id)),
        unload: (favorite) => void this.#unload(Number(favorite.id))
      },
      () => document.querySelector(selectors.get("browser")) ?? document.body
    );
    this.#view.element.setAttribute(TILE_SOURCE_ATTRIBUTE, PINNED_TILE_SOURCE);
    this.#tileMinus = new PinnedTileMinus({
      document,
      grid: () => this.#view.element,
      unload: (tabId) => void this.#unload(tabId)
    });
    this.#anchor = TabBarAnchor.of(document, selectors.get("tabListHost"), selectors.get("browser"));
    this.#changes = new TabChanges(tabs, logger, () => this.#task.request());
    this.#task = new SerialTask(
      () => this.#read(),
      (error) => logger.error("Could not read the pinned tabs", error)
    );
  }
  /**
   * Picks the tabs that become tiles: the pinned tabs of the shown workspace that are
   * not linked to a Favorite of the bookmark folder, by position.
   *
   * @param windowTabs Every tab of the window.
   * @param maxTiles Most tiles shown.
   * @param workspace The shown workspace, or null outside any workspace.
   * @returns The tabs of the tiles, in order.
   */
  static tilesOf(windowTabs, maxTiles, workspace) {
    return windowTabs.filter((tab) => tab.id !== void 0 && tab.pinned === true && TabData.of(tab) === workspace).filter((tab) => TabData.ownOf(tab).favoriteId === void 0).sort((a, b) => a.index - b.index).slice(0, maxTiles);
  }
  /**
   * Reads the tabs again, after the shown workspace changed.
   */
  refresh() {
    this.#task.request();
  }
  /**
   * @returns How many tiles are shown.
   */
  get count() {
    return this.#view.count;
  }
  /**
   * @returns The element of the grid, whether or not it is in the window.
   */
  get element() {
    return this.#view.element;
  }
  /**
   * Reads the pinned tabs and starts following the tabs.
   */
  async start() {
    this.#changes.start();
    this.#stopLabels = this.#deps.labels.onChange(() => this.#show());
    this.#tileMinus.start();
    this.#task.request();
    await this.#task.idle();
  }
  /**
   * Removes the tiles and every listener, and shows the pinned tabs in the list again.
   */
  stop() {
    this.#stopLabels?.();
    this.#stopLabels = null;
    this.#changes.stop();
    this.place(false);
    this.#tileMinus.stop();
    this.#view.destroy();
    this.#deps.hiddenTabs.clear(HIDDEN_OWNER);
  }
  /**
   * Shows or hides the tiles above the tab list, and hides or shows their tabs in the list.
   *
   * @param visible Whether the vertical tab bar is shown and there are tiles.
   * @returns The grid element when it is in place, otherwise null.
   */
  place(visible) {
    if (!visible) {
      this.#detach?.();
      this.#detach = null;
      this.#deps.hiddenTabs.clear(HIDDEN_OWNER);
      return null;
    }
    try {
      this.#detach ??= this.#anchor.add(this.#view.element, PINNED_GRID_ORDER, TOP_PLACE);
    } catch {
      return null;
    }
    this.#deps.hiddenTabs.set(HIDDEN_OWNER, this.#tabIds);
    return this.#view.element;
  }
  async #read() {
    const windowTabs = await this.#deps.tabs.query({ currentWindow: true });
    const tiles = PinnedFavorites.tilesOf(windowTabs, this.#deps.maxTiles, this.#deps.shown());
    this.#tabIds = tiles.map((tab) => tab.id);
    this.#tiles = tiles.map((tab) => PinnedFavorites.#favoriteOf(tab));
    this.#show();
    this.#view.apply(new Map(tiles.map((tab) => [String(tab.id), PinnedFavorites.#stateOf(tab)])));
    this.#deps.onChange();
  }
  #show() {
    this.#view.show(this.#tiles.map((favorite) => FavoriteLabels.apply(favorite, this.#deps.labels)));
    this.#tileMinus.sync();
  }
  static #favoriteOf(tab) {
    const url = tab.url ?? tab.pendingUrl ?? "";
    const labelKey = LabelKeys.page(tab);
    return { id: String(tab.id), title: tab.title ?? url, url, ...labelKey === null ? {} : { labelKey } };
  }
  static #stateOf(tab) {
    return { active: tab.active, unloaded: UnloadedTabs.isUnloaded(tab) };
  }
  async #open(tabId) {
    try {
      const tab = await this.#deps.tabs.get(tabId);
      await this.#deps.tabs.activate(tabId);
      if (UnloadedTabs.isUnloaded(tab)) {
        await this.#load(tabId, tab);
      }
    } catch (error) {
      this.#deps.logger.error("Could not open the pinned tab", error);
    }
  }
  async #load(tabId, tab) {
    const own = OwnPage.of(tab);
    if (own === null) {
      await this.#deps.tabs.reload(tabId);
    } else {
      await this.#deps.tabs.update(tabId, { url: own });
    }
  }
  async #unload(tabId) {
    try {
      await new TabUnloader(this.#deps.tabs).unload(tabId);
    } catch (error) {
      this.#deps.logger.error("Could not unload the pinned tab", error);
    }
  }
}
export {
  PINNED_GRID_ORDER,
  PinnedFavorites,
  TILE_SOURCE_ATTRIBUTE
};
