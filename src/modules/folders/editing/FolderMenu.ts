import type { ContextMenu } from '../../../core/dom/ContextMenu.js';
import { LIVE_FOLDER_ATTRIBUTE } from '../view/FolderRowElement.js';
import type { FolderMenuItems } from './FolderMenuItems.js';

const FOLDER_ATTRIBUTE = 'data-vivarcdi-folder-id';
const DEPTH_ATTRIBUTE = 'data-vivarcdi-depth';

export interface FolderMenuDependencies {
  /** The document of Vivaldi's browser window. */
  document: Document;
  menu: Pick<ContextMenu, 'open' | 'close'>;
  items: Pick<FolderMenuItems, 'for'>;
}

export class FolderMenu {
  #deps: FolderMenuDependencies;
  #onContext = (event: Event): void => this.#context(event as MouseEvent);

  /**
   * The menu of a folder row of the folders section, opened with a right click in place of
   * Vivaldi's own. The rows of a live folder keep the menu of their module.
   *
   * @param dependencies Everything it collaborates with.
   */
  constructor(dependencies: FolderMenuDependencies) {
    this.#deps = dependencies;
  }

  /**
   * Starts listening to `contextmenu`, in the capture phase.
   */
  public attach(): void {
    this.#deps.document.addEventListener('contextmenu', this.#onContext, true);
  }

  /**
   * Stops listening and closes the menu.
   */
  public detach(): void {
    this.#deps.document.removeEventListener('contextmenu', this.#onContext, true);
    this.#deps.menu.close();
  }

  #context(event: MouseEvent): void {
    const row = FolderMenu.#rowOf(event.target as Element | null);
    const folderId = row?.getAttribute(FOLDER_ATTRIBUTE) ?? null;
    if (row === null || folderId === null) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    this.#deps.menu.open(this.#deps.items.for(folderId, Number(row.getAttribute(DEPTH_ATTRIBUTE) ?? 0)), event.clientX, event.clientY);
  }

  static #rowOf(target: Element | null): Element | null {
    const row = target?.closest?.(`[${FOLDER_ATTRIBUTE}]`) ?? null;
    return row === null || row.hasAttribute(LIVE_FOLDER_ATTRIBUTE) ? null : row;
  }
}
