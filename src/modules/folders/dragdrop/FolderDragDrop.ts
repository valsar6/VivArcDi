import type { BookmarkWriter } from '../../../core/browser/bookmarks/BookmarkWriter.js';
import type { ContextMenu, MenuItem } from '../../../core/dom/ContextMenu.js';
import type { DragPill } from '../../../shared/dragdrop/DragPill.js';
import { FavoriteDropZone } from '../../../shared/dragdrop/FavoriteDropZone.js';
import { ROWS_DRAWN_EVENT } from '../../../shared/links/InPlaceEditor.js';
import { LinkId } from '../../../shared/links/LinkId.js';
import { LinkDropZone } from '../../../shared/dragdrop/LinkDropZone.js';
import type { Logger } from '../../../core/support/Logger.js';
import { RowDrag } from '../../../shared/dragdrop/RowDrag.js';
import { TabDragPill } from '../../../shared/dragdrop/TabDragPill.js';
import { TabDragRelease } from '../../../shared/dragdrop/TabDragRelease.js';
import { TodayList } from '../../../shared/tabs/TodayList.js';
import { DropPlace } from './DropPlace.js';
import { DropTargets, LINK_ATTRIBUTE } from './DropTargets.js';
import type { DropTarget } from './DropTargets.js';
import { FolderLinkTargets } from './FolderLinkTargets.js';
import { LinkRemoval } from '../favoritelinks/LinkRemoval.js';
import type { LinkRemovalTabs } from '../favoritelinks/LinkRemoval.js';
import { PanelBookmarkDrop } from './PanelBookmarkDrop.js';
import { FolderMenu } from '../editing/FolderMenu.js';
import { FolderMenuItems } from '../editing/FolderMenuItems.js';
import type { FolderActions } from '../editing/FolderMenuItems.js';
import { LinkMenuItems } from '../editing/LinkMenuItems.js';
import type { LinkActions } from '../editing/LinkMenuItems.js';
import { REMOVE_PIN_LABEL, TILE_TAB_LABEL } from '../../../shared/tabs/CommandLabels.js';
import { RowMenu } from '../editing/RowMenu.js';
import { TabDrops } from './TabDrops.js';
import type { TabLinks } from '../links/TabLinks.js';
import type { WorkspaceFavorites } from '../favoritelinks/WorkspaceFavorites.js';

export interface FolderDragDropDependencies {
  /** The document of Vivaldi's browser window. */
  document: Document;
  /** Selector of Vivaldi's tab wrapper. */
  wrapperSelector: string;
  /** Selector of Vivaldi's tab list. */
  stripSelector: string;
  /** Selector of the slots of the tab list that are not today's tabs. */
  skipSelector: string;
  /** The pill that follows the pointer while something is dragged. */
  pill: Pick<DragPill, 'show' | 'move' | 'hide'>;
  /** The menu of a link row and of a folder row. */
  menu: Pick<ContextMenu, 'open' | 'close'>;
  /** Gives the element of the folders section. */
  section: () => HTMLElement;
  /** Gives the element of the space header, if there is one. */
  header: () => HTMLElement | null;
  /** What the items of the link menu do, except Remove pin and Tile tab. */
  linkActions: Omit<LinkActions, 'removePin' | 'tileTab'>;
  /** What the items of the folder menu do. */
  folderActions: FolderActions;
  tabs: LinkRemovalTabs;
  /** The workspace Vivaldi shows; null when it shows none. */
  shown: () => string | null;
  writer: Pick<BookmarkWriter, 'get'>;
  /** Writes the link between a tab and a bookmark. */
  tabLinks: Pick<TabLinks, 'link' | 'unlink'>;
  favorites: Pick<WorkspaceFavorites, 'add' | 'addLink' | 'copy' | 'take'>;
  /** Shows a short message to the user. */
  notify: (text: string) => void;
  /** Index among the children of the root of a bookmark; undefined for the end. */
  indexBefore: (bookmarkId: string | null) => number | undefined;
  logger: Logger;
}

export class FolderDragDrop {
  #document: Document;
  #targets: DropTargets;
  #onRowsDrawn = (): void => this.#targets.restore();
  #release: TabDragRelease<DropTarget>;
  #rowDrag: RowDrag;
  #menus: Array<Pick<RowMenu | FolderMenu, 'attach' | 'detach'>>;
  #panelDrop: PanelBookmarkDrop;
  #zone: LinkDropZone;
  #linkTargets: FolderLinkTargets;
  #unregister: (() => void) | null = null;

  /**
   * Lets a tab of Vivaldi's list be released over a folder, between two rows of the section or on
   * the space header to become a link there, with the mouse or with an HTML5 drop, and a bookmark
   * or folder of the Bookmarks panel be dropped there to be copied. A link row can be dragged out
   * of the section onto today's list or the Favorites grid, through `LinkRemoval`, which its
   * right-click menu also offers as Remove pin and Tile tab, and a folder row has its own right-click menu; the rows of a live folder are not
   * bookmarks and stay where they are. A pill with the icon and the title
   * follows what is dragged. It marks the target under the pointer while either is dragged, also
   * when the rows are drawn again under a pointer that does not move, and
   * offers the same places to the other modules through `LinkDropZone`.
   *
   * @param dependencies Everything it collaborates with.
   */
  constructor({ document, wrapperSelector, stripSelector, skipSelector, pill, menu, linkActions, folderActions, section, header, shown, tabs, writer, tabLinks, favorites, notify, indexBefore, logger }: FolderDragDropDependencies) {
    const targets = new DropTargets(section, header);
    this.#document = document;
    this.#targets = targets;
    const drops = new TabDrops({ tabs, favorites, indexBefore, logger });
    this.#release = new TabDragRelease<DropTarget>({
      document,
      wrapperSelector,
      place: {
        at: (x, y): DropTarget | null => targets.at(x, y),
        mark: (target): void => targets.mark(target),
        clear: (): void => targets.clear(),
        release: (tabId, target): void => void drops.drop(tabId, target),
      },
      ...new TabDragPill({ document, wrapperSelector, tabs, pill, logger }).hooks(),
    });
    const removal = new LinkRemoval({
      tabs, shown, writer, links: tabLinks, favorites,
      grid: FavoriteDropZone.of(document),
      today: new TodayList({ document, stripSelector, wrapperSelector, skipSelector }),
      notify,
      logger,
    });
    this.#rowDrag = new RowDrag({
      document,
      container: section,
      selector: `[${LINK_ATTRIBUTE}]`,
      idAttribute: LINK_ATTRIBUTE,
      accepts: (linkId): boolean => !LinkId.isVirtual(linkId),
      onMove: (_linkId, x, y): void => removal.over(x, y),
      onDrop: (linkId, x, y): void => void removal.release(linkId, x, y),
      onEnd: (): void => removal.clear(),
      pill,
      announce: 'link',
    });
    this.#menus = [new RowMenu({ document, menu, items: FolderDragDrop.#linkItems(linkActions, removal) }), new FolderMenu({ document, menu, items: new FolderMenuItems(folderActions) })];
    this.#zone = LinkDropZone.of(document);
    this.#linkTargets = new FolderLinkTargets({ targets, place: new DropPlace(indexBefore), favorites, logger });
    this.#panelDrop = new PanelBookmarkDrop({ document, targets, place: new DropPlace(indexBefore), favorites });
  }

  static #linkItems(actions: Omit<LinkActions, 'removePin' | 'tileTab'>, removal: Pick<LinkRemoval, 'removePin' | 'tile'>): LinkMenuItems {
    return new LinkMenuItems({
      ...actions,
      removePin: (linkId): MenuItem => ({ label: REMOVE_PIN_LABEL, run: (): void => void removal.removePin(linkId) }),
      tileTab: (linkId): MenuItem => ({ label: TILE_TAB_LABEL, run: (): void => void removal.tile(linkId) }),
    });
  }

  /**
   * Starts following the mouse and the drag events, and offers the places to `LinkDropZone`.
   */
  public start(): void {
    this.#release.start();
    this.#rowDrag.attach();
    this.#menus.forEach((menu) => menu.attach());
    this.#panelDrop.attach();
    this.#document.addEventListener(ROWS_DRAWN_EVENT, this.#onRowsDrawn);
    this.#unregister = this.#zone.register(this.#linkTargets);
  }

  /**
   * Stops following the mouse and the drag events, removes the mark and withdraws the places.
   */
  public stop(): void {
    this.#release.stop();
    this.#rowDrag.detach();
    this.#menus.forEach((menu) => menu.detach());
    this.#panelDrop.detach();
    this.#document.removeEventListener(ROWS_DRAWN_EVENT, this.#onRowsDrawn);
    this.#unregister?.();
    this.#unregister = null;
  }
}
