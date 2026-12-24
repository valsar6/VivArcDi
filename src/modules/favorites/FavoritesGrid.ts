import { LinkLabels } from '../../core/browser/LinkLabels.js';
import type { BrowserBookmarks } from '../../core/browser/bookmarks/BrowserBookmarks.js';
import { DomQuery } from '../../core/dom/DomQuery.js';
import { FrameTask } from '../../core/support/FrameTask.js';
import { HiddenTabMarker } from '../../shared/tabs/HiddenTabMarker.js';
import { HiddenTabs } from '../../shared/tabs/HiddenTabs.js';
import type { Logger } from '../../core/support/Logger.js';
import { Module, type ModuleContext } from '../../core/boot/Module.js';
import type { SelectorCatalog } from '../../core/dom/SelectorCatalog.js';
import type { BrowserTabs } from '../../core/browser/BrowserTabs.js';
import type { ShownWorkspaceId } from '../../core/workspaces/ActiveWorkspace.js';
import { TabUnloader } from '../../core/tabs/TabUnloader.js';
import { BookmarkFavorites } from './BookmarkFavorites.js';
import type { BookmarkFavoritesDependencies } from './BookmarkFavorites.js';
import { FavoriteTagger } from './FavoriteTagger.js';
import type { UnloadedLookup } from './FavoriteTagger.js';
import { FAVORITES_GRID_OPTIONS, type FavoritesGridOptions } from './FavoritesGridOptions.js';
import { GridDragging } from './GridDragging.js';
import { GridDropZone } from './GridDropZone.js';
import { GridLayout } from './GridLayout.js';
import { MiddleClickUnload } from './MiddleClickUnload.js';
import { PinnedFavorites } from './PinnedFavorites.js';
import { TileLinkCommands } from './TileLinkCommands.js';
import { Toast } from '../../core/dom/Toast.js';
import type { TileSource } from './TileSource.js';
import { UnloadedTabs } from '../../shared/tabs/UnloadedTabs.js';
const NO_TABS: UnloadedLookup = { has: () => false };
const NOTHING_PLACED: Readonly<PlacedGrid> = { grid: null, count: 0 };

interface PlacedGrid { grid: HTMLElement | null; count: number; }
type TileDependencies = Omit<BookmarkFavoritesDependencies, 'bookmarks' | 'folder'>;

const TOAST_MS = 2000;

export class FavoritesGrid extends Module<FavoritesGridOptions> {
  public static override id = 'favorites-grid';

  public static override options = FAVORITES_GRID_OPTIONS;

  #document: Document | null = null;
  #selectors: SelectorCatalog | null = null;
  #settings: FavoritesGridOptions = FAVORITES_GRID_OPTIONS.defaults;
  #observer: MutationObserver | null = null;
  #refresh: FrameTask | null = null;
  #tagger: FavoriteTagger | null = null;
  #layout: GridLayout | null = null;
  #pinnedLayout: GridLayout | null = null;
  #unloadedTabs: UnloadedTabs | null = null;
  #middleClick: MiddleClickUnload | null = null;
  #fromBookmarks: BookmarkFavorites | null = null;
  #hiddenTabs: HiddenTabs | null = null;
  #hiddenMarker: HiddenTabMarker | null = null;
  #fromPinned: PinnedFavorites | null = null;
  #dragging: GridDragging | null = null;
  #toast: Toast | null = null;
  #shown: ShownWorkspaceId = () => null;
  #stopWorkspace: (() => void) | null = null;

  /**
   * Shows the Favorites as an Arc-style grid of icon tiles at the top of a vertical tab bar.
   * With `chrome.bookmarks` and `chrome.tabs`, the Favorites are the links of a bookmark folder,
   * the same in every workspace, and each opens a pinned tab hidden from the list. The other
   * pinned tabs of the workspace become tiles under them, drawn the same way, or the only tiles
   * while the folder is missing or has no links, and their slots are hidden from the list, so
   * Vivaldi's own group of pinned tabs never shows. Without `chrome.tabs`, the first
   * pinned tabs are laid out as a grid in Vivaldi's own list. Tiles of unloaded tabs are dimmed,
   * and a middle click unloads a tile instead of closing it. A tab of the list released over
   * the bookmark tiles becomes a Favorite, and a tile dragged out of them leaves the Favorites and
   * keeps its page as a folder link or a Today tab.
   *
   * @param context What the module may use.
   */
  public override async start(context: ModuleContext<FavoritesGridOptions>): Promise<void> {
    const { document, selectors, logger, options, tabs, bookmarks, storage } = context;
    this.#settings = options;
    this.#document = document;
    this.#selectors = selectors;
    this.#refresh = new FrameTask(() => this.#update());
    this.#layout = new GridLayout(this.#settings);
    this.#pinnedLayout = new GridLayout(this.#settings);
    const labels = LinkLabels.of(storage, logger);

    if (tabs.available) {
      this.#unloadedTabs = new UnloadedTabs(tabs, () => this.#refresh?.request());
      this.#startMiddleClick(this.#settings, tabs, logger);
    } else {
      logger.warn('chrome.tabs is missing: unloaded tiles are not dimmed and middle click closes tabs');
    }
    this.#tagger = new FavoriteTagger(selectors, this.#settings.maxTiles, this.#unloadedTabs ?? NO_TABS);
    this.#hiddenTabs = HiddenTabs.of(document);
    this.#hiddenMarker = new HiddenTabMarker(document, selectors, this.#hiddenTabs);
    this.#hiddenMarker.start();

    this.#observer = new MutationObserver(() => this.#refresh?.request());
    this.#observer.observe(DomQuery.require(document, selectors.get('browser')), {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class'],
    });
    this.#followWorkspace(context);
    const tiles = this.#tileDependencies(tabs, labels, logger);
    this.#fromPinned = tiles === null ? null : new PinnedFavorites(tiles);
    this.#update();
    await this.#unloadedTabs?.start().catch((error: unknown) => logger.error('Could not read unloaded tabs', error));
    await this.#fromPinned?.start().catch((error: unknown) => logger.error('Could not read the pinned tabs', error));
    await this.#startBookmarks(tiles, bookmarks, logger);
    this.#startDragging(context);
  }

  /**
   * Removes the grid and every listener, leaving Vivaldi's tab bar as it was.
   */
  public override stop(): void {
    this.#observer?.disconnect();
    this.#refresh?.cancel();
    this.#middleClick?.detach();
    this.#unloadedTabs?.stop();
    this.#stopBookmarks();
    this.#layout?.release();
    this.#pinnedLayout?.release();
    this.#tagger?.clear();
    this.#observer = null;
    this.#middleClick = null;
    this.#unloadedTabs = null;
  }

  #followWorkspace({ activeWorkspace }: ModuleContext<FavoritesGridOptions>): void {
    this.#shown = (): string | null => activeWorkspace.current;
    this.#stopWorkspace = activeWorkspace.onChange(() => {
      this.#fromPinned?.refresh();
      this.#fromBookmarks?.refresh();
    });
  }

  #stopBookmarks(): void {
    this.#stopWorkspace?.();
    this.#stopWorkspace = null;
    this.#dragging?.stop();
    this.#toast?.remove();
    this.#toast = null;
    this.#fromBookmarks?.stop();
    this.#fromPinned?.stop();
    this.#hiddenMarker?.stop();
    this.#fromBookmarks = null;
    this.#fromPinned = null;
    this.#hiddenMarker = null;
    this.#hiddenTabs = null;
  }

  #startMiddleClick(settings: FavoritesGridOptions, tabs: BrowserTabs, logger: Logger): void {
    if (!settings.unloadOnMiddleClick || this.#document === null || this.#selectors === null) {
      return;
    }
    this.#middleClick = new MiddleClickUnload({
      document: this.#document,
      unloader: new TabUnloader(tabs),
      wrapperSelector: this.#selectors.get('tabWrapper'),
      logger,
    });
    this.#middleClick.attach();
  }

  #tileDependencies(tabs: BrowserTabs, labels: LinkLabels, logger: Logger): TileDependencies | null {
    const document = this.#document;
    const selectors = this.#selectors;
    const hiddenTabs = this.#hiddenTabs;
    if (!tabs.available || document === null || hiddenTabs === null || selectors?.has('tabListHost') !== true) {
      return null;
    }
    const onChange = (): void => this.#refresh?.request();
    return { document, labels, selectors, tabs, logger, maxTiles: this.#settings.maxTiles, hiddenTabs, shown: this.#shown, onChange };
  }

  async #startBookmarks(tiles: TileDependencies | null, bookmarks: BrowserBookmarks | undefined, logger: Logger): Promise<void> {
    if (tiles === null || bookmarks?.available !== true) {
      logger.warn('Bookmarks, tabs or the tab list are missing: the Favorites are the first pinned tabs');
      return;
    }
    this.#fromBookmarks = new BookmarkFavorites({ ...tiles, bookmarks, folder: this.#settings.folder });
    await this.#fromBookmarks.start().catch((error: unknown) => logger.error('Could not read the Favorites folder', error));
  }

  #startDragging(context: ModuleContext<FavoritesGridOptions>): void {
    const { tabs, bookmarkWriter: writer, prefs, logger } = context;
    if (this.#fromBookmarks === null || !writer.available || this.#document === null || this.#selectors === null) {
      return;
    }
    const toast = new Toast({ document: this.#document, parent: this.#document.querySelector(this.#selectors.get('browser')) ?? this.#document.body, durationMs: TOAST_MS });
    this.#toast = toast;
    const tileLinks = TileLinkCommands.of(context, (text, kind) => toast.show(text, kind));
    this.#dragging = new GridDragging({ document: this.#document, selectors: this.#selectors, tabs, writer, folder: this.#settings.folder, maxTiles: this.#settings.maxTiles, redraw: (): void => this.#refresh?.request(), logger, prefs, favorites: this.#fromBookmarks, pinned: this.#fromPinned, tileLinks, shown: this.#shown });
    this.#dragging.start();
  }

  #update(): void {
    const tagger = this.#tagger;
    const tabBar = this.#tabBar();
    if (tagger === null || tabBar === undefined) {
      return;
    }
    tagger.maxTiles = this.#fromPinned === null ? this.#settings.maxTiles : 0;
    const strip = tagger.apply(tabBar);
    this.#dragging?.placeFirstTile(this.#layOut(strip, tagger.tileCount));
  }

  #layOut(strip: HTMLElement | null, stripTiles: number): boolean {
    const favorites = FavoritesGrid.#placed(this.#fromBookmarks, strip !== null);
    const others = FavoritesGrid.#placed(this.#fromPinned, strip !== null);
    const [main, below] = favorites === null ? [others, NOTHING_PLACED] : [favorites, others ?? NOTHING_PLACED];
    const top = main ?? { grid: strip, count: stripTiles };
    this.#layout?.follow(top.grid, top.count, Number(GridDropZone.addsTile(top.grid)));
    this.#pinnedLayout?.follow(below.grid, below.count);
    return strip !== null && top.count + below.count === 0;
  }

  static #placed(source: TileSource | null, shown: boolean): PlacedGrid | null {
    const grid = source?.place(shown && source.count > 0) ?? null;
    return source === null || grid === null ? null : { grid, count: source.count };
  }

  #tabBar(): Element | null | undefined {
    if (this.#document === null || this.#selectors === null) {
      return undefined;
    }
    return this.#document.querySelector(this.#selectors.get('tabBar'));
  }
}
