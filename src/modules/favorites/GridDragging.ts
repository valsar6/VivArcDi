import type { BookmarkWriter } from '../../core/browser/bookmarks/BookmarkWriter.js';
import { ContextMenu } from '../../core/dom/ContextMenu.js';
import { DragPill } from '../../shared/dragdrop/DragPill.js';
import type { BrowserTabs } from '../../core/browser/BrowserTabs.js';
import { FavoriteDropZone } from '../../shared/dragdrop/FavoriteDropZone.js';
import { LinkDropZone } from '../../shared/dragdrop/LinkDropZone.js';
import type { Logger } from '../../core/support/Logger.js';
import { RowDrag } from '../../shared/dragdrop/RowDrag.js';
import type { SelectorCatalog } from '../../core/dom/SelectorCatalog.js';
import { TodayList } from '../../shared/tabs/TodayList.js';
import { FavoriteDrop } from './FavoriteDrop.js';
import { FavoriteRemoval } from './FavoriteRemoval.js';
import { FavoriteReorder } from './FavoriteReorder.js';
import { TILE_ATTRIBUTE } from './FavoritesView.js';
import { FirstTileArea } from './FirstTileArea.js';
import { GridDropZone } from './GridDropZone.js';
import { GridFavoriteTargets } from './GridFavoriteTargets.js';
import { LinkedTabs } from './LinkedTabs.js';
import { TileDrag } from './TileDrag.js';
import type { ShownWorkspaceId } from '../../core/workspaces/ActiveWorkspace.js';
import type { BrowserPrefs } from '../../core/browser/BrowserPrefs.js';
import type { TileLinkCommands } from './TileLinkCommands.js';
import { TileMenu } from './TileMenu.js';
import { TileWebPanels } from './TileWebPanels.js';
import { TabToFavorite } from './TabToFavorite.js';

export interface GridDraggingDependencies {
  /** The document of Vivaldi's browser window. */
  document: Document;
  /** Needs `tabWrapper` and `tabStrip`. */
  selectors: SelectorCatalog;
  tabs: BrowserTabs;
  writer: BookmarkWriter;
  /** Path of the Favorites folder. */
  folder: string;
  /** Most links the Favorites folder keeps. */
  maxTiles: number;
  /** Called when the gap changes, so the grid lays out the preview again. */
  redraw: () => void;
  logger: Logger;
  /** The shown workspace, where the tab of a tile is looked up. */
  shown: ShownWorkspaceId;
  /** Vivaldi's preferences, for the web panel command of a tile. */
  prefs: BrowserPrefs;
  /** The bookmark Favorites: whether they are shown, and the element of their grid. */
  favorites: { readonly active: boolean; readonly element: HTMLElement };
  /** The pinned tiles under them, if there are any. */
  pinned: { readonly element: HTMLElement } | null;
  /** The link commands of the menu of a tile; without them the menu has none. */
  tileLinks?: TileLinkCommands;
}

const inWindow = (element: HTMLElement | undefined): HTMLElement | null => (element?.parentElement == null ? null : element);

export class GridDragging {
  #toFavorite: TabToFavorite;
  #tileDrag: RowDrag;
  #tileMenu: TileMenu;
  #zone: FavoriteDropZone;
  #targets: GridFavoriteTargets;
  #unregister: (() => void) | null = null;
  #firstTile: FirstTileArea;
  #tileLinks: TileLinkCommands | undefined;

  /**
   * Both directions of dragging on the Favorites grid: a tab of the list released over the grid
   * becomes a Favorite, and a tile dragged out of the grid takes the Favorite out and keeps the
   * page, as a link of a folder or as a Today tab, while a tile released on the grid changes the
   * order of the Favorites. The grid is also offered to the folders
   * through `FavoriteDropZone`, as the place where a link dragged out of them becomes a Favorite.
   * A pill with the icon and the title follows what is dragged, and the right-click menu of a tile
   * offers Untile tab and Pin tab, which do the same moves without dragging, and a web panel command.
   *
   * @param dependencies Everything it collaborates with.
   */
  constructor({ document, selectors, tabs, writer, folder, maxTiles, redraw, logger, prefs, favorites, pinned, tileLinks, shown }: GridDraggingDependencies) {
    const wrapperSelector = selectors.get('tabWrapper');
    const stripSelector = selectors.get('tabStrip');
    const grid = (): HTMLElement | null => (favorites.active ? inWindow(favorites.element) : null);
    const below = (): HTMLElement | null => inWindow(pinned?.element);
    const links = new LinkedTabs(tabs, shown, logger);
    const firstTile = new FirstTileArea({ document, hostSelector: selectors.get('tabListHost'), browserSelector: selectors.get('browser') });
    this.#firstTile = firstTile;
    const zone = new GridDropZone({ document, grid, below, empty: (): HTMLElement | null => firstTile.element, redraw });
    const drop = new FavoriteDrop({ tabs, writer, links, folder, maxTiles, logger });
    const pill = DragPill.of(document, selectors);
    this.#toFavorite = new TabToFavorite({ document, wrapperSelector, zone, drop, tabs, pill, logger });
    this.#zone = FavoriteDropZone.of(document);
    this.#targets = new GridFavoriteTargets({ zone, drop });
    const removal = new FavoriteRemoval({
      tabs,
      writer,
      links,
      zone: LinkDropZone.of(document),
      today: new TodayList({ document, stripSelector, wrapperSelector, skipSelector: TodayList.skippedBy(selectors) }),
      logger,
    });
    const tileDrag = new TileDrag({ grid, zone, removal, reorder: new FavoriteReorder({ writer, logger }) });
    this.#tileDrag = new RowDrag({
      document,
      container: grid,
      selector: `[${TILE_ATTRIBUTE}]`,
      idAttribute: TILE_ATTRIBUTE,
      onMove: (favoriteId, x, y): void => tileDrag.over(favoriteId, x, y),
      onDrop: (favoriteId, x, y): void => void tileDrag.release(favoriteId, x, y),
      onEnd: (): void => tileDrag.clear(),
      pill,
      announce: 'tile',
    });
    const menu = new ContextMenu({ document, parent: (): Element => document.querySelector(selectors.get('browser')) ?? document.body });
    const panels = TileWebPanels.of({ document, selectors, prefs, writer, logger }) ?? undefined;
    this.#tileMenu = new TileMenu({ document, grid, menu, removal, panels, links: tileLinks });
    this.#tileLinks = tileLinks;
  }

  /**
   * Starts following the mouse and the drag events, and offers the grid to `FavoriteDropZone`.
   */
  public start(): void {
    this.#toFavorite.start();
    this.#tileDrag.attach();
    this.#tileMenu.attach();
    this.#unregister = this.#zone.register(this.#targets);
  }

  /**
   * Stops following the mouse and the drag events, removes the marks and withdraws the grid.
   */
  public stop(): void {
    this.#toFavorite.stop();
    this.#tileDrag.detach();
    this.#tileMenu.detach();
    this.#tileLinks?.stop();
    this.#unregister?.();
    this.#unregister = null;
    this.#firstTile.destroy();
  }

  /**
   * Shows the area of the first tile above the space header, or removes it.
   *
   * @param visible Whether the tab bar is shown and no tile is in it.
   */
  public placeFirstTile(visible: boolean): void {
    this.#firstTile.place(visible);
  }
}
