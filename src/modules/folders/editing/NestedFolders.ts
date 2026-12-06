import type { ToastKind } from '../../../core/dom/Toast.js';
import type { WorkspaceFavorites } from '../favoritelinks/WorkspaceFavorites.js';
import type { OpenFolders } from '../tree/OpenFolders.js';
import type { FolderSectionView } from '../view/FolderSectionView.js';

export const NESTED_FAILED_TEXT = 'Could not create the folder';

export interface NestedFoldersDependencies {
  favorites: Pick<WorkspaceFavorites, 'addFolder'>;
  openFolders: Pick<OpenFolders, 'open'>;
  /** Draws the section again from the bookmarks. */
  redraw: () => void;
  view: Pick<FolderSectionView, 'edit'>;
  /** Shows a short message to the user. */
  notify: (text: string, kind?: ToastKind) => void;
}

export class NestedFolders {
  #deps: NestedFoldersDependencies;

  /**
   * The command `New Nested Folder…`: creates `Untitled` as the last child of a folder, opens the
   * folder and starts editing the name of the new one. When the bookmark cannot be written, nothing
   * else changes and a toast says it; `WorkspaceFavorites` logs the problem.
   *
   * @param dependencies Everything it collaborates with.
   */
  constructor(dependencies: NestedFoldersDependencies) {
    this.#deps = dependencies;
  }

  /**
   * @param parentId The bookmark id of the folder that gets the new one.
   */
  public async create(parentId: string): Promise<void> {
    const { favorites, openFolders, redraw, view, notify } = this.#deps;
    const id = await favorites.addFolder({ parentId });
    if (id === null) {
      notify(NESTED_FAILED_TEXT, 'error');
      return;
    }
    openFolders.open(parentId);
    redraw();
    view.edit(id);
  }
}
