import type { BrowserTabs } from '../../core/browser/BrowserTabs.js';
import type { DragPill } from '../../shared/dragdrop/DragPill.js';
import type { Logger } from '../../core/support/Logger.js';
import { TabDragPill } from '../../shared/dragdrop/TabDragPill.js';
import { TabDragRelease } from '../../shared/dragdrop/TabDragRelease.js';
import type { FavoriteDrop } from './FavoriteDrop.js';
import type { GridDropZone, GridTarget } from './GridDropZone.js';

export interface TabToFavoriteDependencies {
  /** The document of Vivaldi's browser window. */
  document: Document;
  /** Selector of Vivaldi's tab wrapper. */
  wrapperSelector: string;
  zone: Pick<GridDropZone, 'at' | 'mark' | 'clear'>;
  drop: Pick<FavoriteDrop, 'add' | 'willAdd'>;
  tabs: Pick<BrowserTabs, 'get'>;
  /** The pill that follows the pointer while a tab is dragged. */
  pill: Pick<DragPill, 'show' | 'move' | 'hide'>;
  logger: Logger;
}

export class TabToFavorite {
  #release: TabDragRelease<GridTarget>;
  #zone: Pick<GridDropZone, 'at' | 'mark' | 'clear'>;
  #drop: Pick<FavoriteDrop, 'add' | 'willAdd'>;
  #tabs: Pick<BrowserTabs, 'get'>;
  #logger: Logger;
  #tabId: number | null = null;
  #target: GridTarget | null = null;
  #adds = false;

  /**
   * Lets a tab of Vivaldi's list be released over the Favorites grid to become a Favorite. It
   * shows the gap under the pointer and the pill of the tab while it is dragged, and once the
   * dragged tab is read it asks `FavoriteDrop.willAdd` to mark the gap `add`, so the preview shows
   * the tile the drop will leave. The release comes either as a mouse event or as an HTML5 drop,
   * which `TabDragRelease` handles once for each press.
   *
   * @param dependencies Everything it collaborates with.
   */
  constructor({ document, wrapperSelector, zone, drop, tabs, pill, logger }: TabToFavoriteDependencies) {
    this.#zone = zone;
    this.#drop = drop;
    this.#tabs = tabs;
    this.#logger = logger;
    const pillHooks = new TabDragPill({ document, wrapperSelector, tabs, pill, logger }).hooks();
    this.#release = new TabDragRelease<GridTarget>({
      document,
      wrapperSelector,
      place: {
        at: (x, y): GridTarget | null => zone.at(x, y),
        mark: (target): void => this.#mark(target),
        clear: (): void => this.#clear(),
        release: (tabId, target): void => void drop.add(tabId, target.beforeId),
      },
      onDrag: (tabId, x, y): void => {
        this.#read(tabId);
        pillHooks.onDrag(tabId, x, y);
      },
      onEnd: (): void => {
        this.#forget();
        pillHooks.onEnd();
      },
    });
  }

  /**
   * Starts following the mouse and the drag events.
   */
  public start(): void {
    this.#release.start();
  }

  /**
   * Stops following the mouse and the drag events, and removes the gap.
   */
  public stop(): void {
    this.#release.stop();
  }

  #mark(target: GridTarget | null): void {
    this.#target = target;
    this.#zone.mark(target, this.#adds ? 'add' : null);
  }

  #clear(): void {
    this.#forget();
    this.#zone.clear();
  }

  #forget(): void {
    this.#target = null;
    this.#tabId = null;
    this.#adds = false;
  }

  #read(tabId: number): void {
    if (tabId === this.#tabId) {
      return;
    }
    this.#tabId = tabId;
    this.#adds = false;
    this.#tabs
      .get(tabId)
      .then((tab) => this.#drop.willAdd(tab))
      .then((adds) => this.#answered(tabId, adds))
      .catch((error: unknown) => this.#logger.warn('could not read the dragged tab for the preview', error));
  }

  #answered(tabId: number, adds: boolean): void {
    if (tabId !== this.#tabId) {
      return;
    }
    this.#adds = adds;
    this.#zone.mark(this.#target, adds ? 'add' : null);
  }
}
