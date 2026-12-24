import { LabelKeys } from "../../core/browser/LinkLabels.js";
import { TOP_PLACE, TabBarAnchor } from "../../core/dom/TabBarAnchor.js";
import { SerialTask } from "../../core/support/SerialTask.js";
import { TabUnloader } from "../../core/tabs/TabUnloader.js";
import { FavoriteLabels } from "./FavoriteLabels.js";
import { FavoriteOpener } from "./FavoriteOpener.js";
import { FavoriteStates } from "./FavoriteStates.js";
import { FavoritesFolder } from "./FavoritesFolder.js";
import { FavoritesView } from "./FavoritesView.js";
import { LinkedTabs } from "./LinkedTabs.js";
import { TabChanges } from "./TabChanges.js";
const GRID_ORDER = 10;
const HIDDEN_OWNER = "favorites-grid";
class BookmarkFavorites {
  #deps;
  #links;
  #view;
  #anchor;
  #detach = null;
  #folder;
  #favorites = null;
  #changes;
  #states;
  #stopLabels = null;
  /**
   * The Favorites drawn from a bookmark folder: the same tiles in every workspace, each one
   * opening a pinned tab of the shown workspace that the tab list hides.
   *
   * @param dependencies Everything it collaborates with.
   */
  constructor(dependencies) {
    const { document, selectors, tabs, bookmarks, logger, folder } = dependencies;
    this.#deps = dependencies;
    this.#links = new LinkedTabs(tabs, dependencies.shown, logger);
    const opener = new FavoriteOpener(tabs, this.#links, new TabUnloader(tabs), logger);
    this.#view = new FavoritesView(
      document,
      {
        open: (favorite) => void opener.open(favorite),
        unload: (favorite) => void opener.unload(favorite)
      },
      () => document.querySelector(selectors.get("browser")) ?? document.body
    );
    this.#anchor = TabBarAnchor.of(document, selectors.get("tabListHost"), selectors.get("browser"));
    this.#folder = new FavoritesFolder(bookmarks, folder, (favorites) => this.#receive(favorites));
    this.#changes = new TabChanges(tabs, logger, () => this.#readStates());
    this.#states = new SerialTask(
      () => this.#applyStates(),
      (error) => logger.error("Could not read the Favorites tabs", error)
    );
  }
  /**
   * Reads the tabs again, after the shown workspace changed.
   */
  refresh() {
    this.#readStates();
  }
  /**
   * @returns Whether the folder was found, so the tiles come from it.
   */
  get active() {
    return this.#favorites !== null;
  }
  /**
   * @returns How many tiles are shown; 0 while the folder is missing.
   */
  get count() {
    return this.active ? this.#view.count : 0;
  }
  /**
   * @returns The element of the grid, whether or not it is in the window.
   */
  get element() {
    return this.#view.element;
  }
  /**
   * Reads the folder and starts following bookmarks and tabs.
   */
  async start() {
    this.#changes.start();
    this.#stopLabels = this.#deps.labels.onChange(() => this.#show());
    await this.#folder.start();
  }
  /**
   * Removes the tiles and every listener.
   */
  stop() {
    this.#stopLabels?.();
    this.#stopLabels = null;
    this.#folder.stop();
    this.#changes.stop();
    this.place(false);
    this.#view.destroy();
    this.#deps.hiddenTabs.clear(HIDDEN_OWNER);
  }
  /**
   * Shows or hides the tiles above the tab list; the shared anchor keeps them there
   * through Vivaldi's redraws.
   *
   * @param visible Whether the vertical tab bar is shown.
   * @returns The grid element when it is in place, otherwise null.
   */
  place(visible) {
    if (!visible || !this.active) {
      this.#detach?.();
      this.#detach = null;
      return null;
    }
    try {
      this.#detach ??= this.#anchor.add(this.#view.element, GRID_ORDER, TOP_PLACE);
    } catch {
      return null;
    }
    return this.#view.element;
  }
  #receive(favorites) {
    const { logger, folder, maxTiles } = this.#deps;
    this.#favorites = favorites === null ? null : favorites.slice(0, maxTiles).map((favorite) => ({ ...favorite, labelKey: LabelKeys.bookmark(favorite.id) }));
    if (favorites === null) {
      logger.warn(`Bookmark folder "${folder}" not found: the Favorites are the first pinned tabs`);
    } else {
      this.#show();
      this.#links.sync(favorites).catch((error) => logger.error("Could not update linked tabs", error));
    }
    this.#readStates();
    this.#deps.onChange();
  }
  #show() {
    const { labels } = this.#deps;
    if (this.#favorites !== null) {
      this.#view.show(this.#favorites.map((favorite) => FavoriteLabels.apply(favorite, labels)));
    }
  }
  #readStates() {
    this.#states.request();
  }
  async #applyStates() {
    if (this.#favorites === null) {
      return;
    }
    const snapshot = await this.#links.snapshot();
    this.#view.apply(FavoriteStates.of(this.#favorites, snapshot));
    const { hiddenTabs } = this.#deps;
    hiddenTabs.set(HIDDEN_OWNER, snapshot.linkedTabIds);
    this.#deps.onChange();
  }
}
export {
  BookmarkFavorites,
  GRID_ORDER
};
