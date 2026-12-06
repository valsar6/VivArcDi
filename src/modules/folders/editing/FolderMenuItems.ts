import type { MenuItem, SubmenuItem } from '../../../core/dom/ContextMenu.js';
import { CHANGE_ICON_LABEL } from '../../../shared/tabs/CommandLabels.js';

export const NEW_NESTED_LABEL = 'New Nested Folder…';
export const RENAME_LABEL = 'Rename…';
export const DUPLICATE_LABEL = 'Duplicate';
export const DELETE_LABEL = 'Delete';

export interface FolderActions {
  /** Creates a folder inside a folder and starts editing its name. */
  newNested: (folderId: string) => void;
  /** Opens the icon picker beside a folder row. */
  changeIcon: (folderId: string) => void;
  /** Whether a folder at a depth can hold a folder that is drawn. */
  canNest: (depth: number) => boolean;
  /** Starts editing the name of a folder row. */
  rename: (folderId: string) => void;
  /** Adds a closed copy of a folder right below it. */
  duplicate: (folderId: string) => void;
  /** The `Move to` submenu of a folder; null when there is no workspace to move to. */
  moveTo: (folderId: string) => SubmenuItem | null;
  /** Moves a folder to the Trash and closes the tabs of its links. */
  remove: (folderId: string) => void;
}

export class FolderMenuItems {
  #actions: FolderActions;

  /**
   * The items of the folder menu in Arc's order, in groups split by a separator. An item is
   * listed only from the release that implements it; a group left empty is dropped with its
   * separator.
   *
   * @param actions What the items do.
   */
  constructor(actions: FolderActions) {
    this.#actions = actions;
  }

  /**
   * @param folderId The bookmark id of the folder that was clicked.
   * @param depth The level of its row, 0 for a top-level folder.
   * @returns The items of its menu.
   */
  public for(folderId: string, depth: number): MenuItem[] {
    return this.#groups(folderId, depth)
      .filter((group) => group.length > 0)
      .flatMap((group, index): MenuItem[] => (index === 0 ? group : [{ separator: true }, ...group]));
  }

  #groups(folderId: string, depth: number): MenuItem[][] {
    const moveTo = this.#actions.moveTo(folderId);
    return [
      [{ label: NEW_NESTED_LABEL, run: (): void => this.#actions.newNested(folderId), disabled: !this.#actions.canNest(depth) }],
      [
        { label: CHANGE_ICON_LABEL, run: (): void => this.#actions.changeIcon(folderId) },
        { label: RENAME_LABEL, run: (): void => this.#actions.rename(folderId) },
      ],
      [{ label: DUPLICATE_LABEL, run: (): void => this.#actions.duplicate(folderId) }, ...(moveTo === null ? [] : [moveTo])],
      [{ label: DELETE_LABEL, run: (): void => this.#actions.remove(folderId) }],
    ];
  }
}
