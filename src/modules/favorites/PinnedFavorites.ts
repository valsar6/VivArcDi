import type { BrowserTabs } from '../../core/browser/BrowserTabs.js';
import type { HiddenTabs } from '../../shared/tabs/HiddenTabs.js';
import type { Logger } from '../../core/support/Logger.js';
import type { SelectorCatalog } from '../../core/dom/SelectorCatalog.js';
import { LabelKeys } from '../../core/browser/LinkLabels.js';
import { SerialTask } from '../../core/support/SerialTask.js';
import { TOP_PLACE, TabBarAnchor } from '../../core/dom/TabBarAnchor.js';
import { TabData } from '../../core/tabs/TabData.js';
import type { ShownWorkspaceId } from '../../core/workspaces/ActiveWorkspace.js';
import { TabUnloader } from '../../core/tabs/TabUnloader.js';
import { OwnPage } from '../../shared/tabs/OwnPage.js';
import { PINNED_TILE_SOURCE, TILE_SOURCE_ATTRIBUTE } from '../../shared/tabs/TabBarMarks.js';
import { GRID_ORDER } from './BookmarkFavorites.js';
import { FavoriteLabels } from './FavoriteLabels.js';
import type { FavoriteLabelStore } from './FavoriteLabels.js';
import type { TileState } from './FavoriteStates.js';
import type { Favorite } from './FavoritesFolder.js';
import { FavoritesView } from './FavoritesView.js';
import { PinnedTileMinus } from './PinnedTileMinus.js';
import { TabChanges } from './TabChanges.js';
import type { TileSource } from './TileSource.js';
import { UnloadedTabs } from '../../shared/tabs/UnloadedTabs.js';

export { TILE_SOURCE_ATTRIBUTE };
const HIDDEN_OWNER = 'pinned-favorites';
export const PINNED_GRID_ORDER = GRID_ORDER + 1;

export type PinnedFavoritesTabs = Pick<BrowserTabs, 'query' | 'activate' | 'reload' | 'update' | 'discard' | 'get' | 'onUpdated' | 'onActivated' | 'onRemoved' | 'onCreated'>;

export interface PinnedFavoritesDependencies {
  /** The document of Vivaldi's browser window. */
  document: Document;
  /** Needs `tabListHost`. */
  selectors: SelectorCatalog;
  /** Tabs API. */
  tabs: PinnedFavoritesTabs;
  /** Reports failures. */
  logger: Logger;
  /** The names and icons the user gave to links. */
  labels: FavoriteLabelStore;
  /** Most tiles shown. */
  maxTiles: number;
  /** Receives the ids of the tabs that tiles stand for, to hide them from the list. */
  hiddenTabs: HiddenTabs;
  /** The workspace whose pinned tabs are the tiles. */
  shown: ShownWorkspaceId;
  /** Called when the tab bar needs marking again. */
  onChange: () => void;
}

export class PinnedFavorites implements TileSource {
  #deps: PinnedFavoritesDependencies;
  #view: FavoritesView;
  #tileMinus: PinnedTileMinus;
  #anchor: TabBarAnchor;
  #changes: TabChanges;
  #task: SerialTask;
  #tabIds: number[] = [];
  #tiles: Favorite[] = [];
  #stopLabels: (() => void) | null = null;
  #detach: (() => void) | null = null;

  /**
   * The pinned tabs of the shown workspace that no Favorite of the bookmark folder stands for,
   * drawn as tiles under the Favorites, or as the only tiles when the folder is missing or has no
   * links. Each pinned tab becomes a tile and its slot in Vivaldi's tab list is hidden, so
   * Vivaldi's own group of pinned tabs never shows; a click on a tile activates that tab.
   *
   * @param dependencies Everything it collaborates with.
   */
  constructor(dependencies: PinnedFavoritesDependencies) {
    const { document, selectors, tabs, logger } = dependencies;
    this.#deps = dependencies;
    this.#view = new FavoritesView(
      document,
      {
        open: (favorite): void => void this.#open(Number(favorite.id)),
        unload: (favorite): void => void this.#unload(Number(favorite.id)),
      },
      () => document.querySelector(selectors.get('browser')) ?? document.body,
    );
    this.#view.element.setAttribute(TILE_SOURCE_ATTRIBUTE, PINNED_TILE_SOURCE);
    this.#tileMinus = new PinnedTileMinus({
      document,
      grid: (): HTMLElement => this.#view.element,
      unload: (tabId): void => void this.#unload(tabId),
    });
    this.#anchor = TabBarAnchor.of(document, selectors.get('tabListHost'), selectors.get('browser'));
    this.#changes = new TabChanges(tabs, logger, () => this.#task.request());
    this.#task = new SerialTask(
      () => this.#read(),
      (error) => logger.error('Could not read the pinned tabs', error),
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
  public static tilesOf(windowTabs: chrome.tabs.Tab[], maxTiles: number, workspace: string | null): chrome.tabs.Tab[] {
    return windowTabs
      .filter((tab) => tab.id !== undefined && tab.pinned === true && TabData.of(tab) === workspace)
      .filter((tab) => TabData.ownOf(tab).favoriteId === undefined)
      .sort((a, b) => a.index - b.index)
      .slice(0, maxTiles);
  }

  /**
   * Reads the tabs again, after the shown workspace changed.
   */
  public refresh(): void {
    this.#task.request();
  }

  /**
   * @returns How many tiles are shown.
   */
  public get count(): number {
    return this.#view.count;
  }

  /**
   * @returns The element of the grid, whether or not it is in the window.
   */
  public get element(): HTMLElement {
    return this.#view.element;
  }

  /**
   * Reads the pinned tabs and starts following the tabs.
   */
  public async start(): Promise<void> {
    this.#changes.start();
    this.#stopLabels = this.#deps.labels.onChange(() => this.#show());
    this.#tileMinus.start();
    this.#task.request();
    await this.#task.idle();
  }

  /**
   * Removes the tiles and every listener, and shows the pinned tabs in the list again.
   */
  public stop(): void {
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
  public place(visible: boolean): HTMLElement | null {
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

  async #read(): Promise<void> {
    const windowTabs = await this.#deps.tabs.query({ currentWindow: true });
    const tiles = PinnedFavorites.tilesOf(windowTabs, this.#deps.maxTiles, this.#deps.shown());
    this.#tabIds = tiles.map((tab) => tab.id as number);
    this.#tiles = tiles.map((tab) => PinnedFavorites.#favoriteOf(tab));
    this.#show();
    this.#view.apply(new Map(tiles.map((tab) => [String(tab.id), PinnedFavorites.#stateOf(tab)])));
    this.#deps.onChange();
  }

  #show(): void {
    this.#view.show(this.#tiles.map((favorite) => FavoriteLabels.apply(favorite, this.#deps.labels)));
    this.#tileMinus.sync();
  }

  static #favoriteOf(tab: chrome.tabs.Tab): Favorite {
    const url = tab.url ?? tab.pendingUrl ?? '';
    const labelKey = LabelKeys.page(tab);
    return { id: String(tab.id), title: tab.title ?? url, url, ...(labelKey === null ? {} : { labelKey }) };
  }

  static #stateOf(tab: chrome.tabs.Tab): TileState {
    return { active: tab.active, unloaded: UnloadedTabs.isUnloaded(tab) };
  }

  async #open(tabId: number): Promise<void> {
    try {
      const tab = await this.#deps.tabs.get(tabId);
      await this.#deps.tabs.activate(tabId);
      if (UnloadedTabs.isUnloaded(tab)) {
        await this.#load(tabId, tab);
      }
    } catch (error) {
      this.#deps.logger.error('Could not open the pinned tab', error);
    }
  }

  async #load(tabId: number, tab: chrome.tabs.Tab): Promise<void> {
    const own = OwnPage.of(tab);
    if (own === null) {
      await this.#deps.tabs.reload(tabId);
    } else {
      await this.#deps.tabs.update(tabId, { url: own });
    }
  }

  async #unload(tabId: number): Promise<void> {
    try {
      await new TabUnloader(this.#deps.tabs).unload(tabId);
    } catch (error) {
      this.#deps.logger.error('Could not unload the pinned tab', error);
    }
  }
}
