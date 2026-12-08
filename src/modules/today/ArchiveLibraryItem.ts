import { ArchiveIcon } from './ArchiveIcon.js';
import { MENU_ITEM_ATTRIBUTE } from '../../shared/library/LibraryEntries.js';
import type { LibraryEntry } from '../../shared/library/LibraryEntries.js';

export const ARCHIVE_TITLE = 'Archive (Cmd/Ctrl+Shift+A)';

export class ArchiveLibraryItem implements LibraryEntry {
  public readonly id = 'archive';

  #document: Document;
  #open: () => void;

  /**
   * The Archive item of the Library menu: it closes the menu, then opens or closes the archive
   * panel, as the Archive icon of the footer does.
   *
   * @param document The browser window document.
   * @param open Opens or closes the archive panel.
   */
  constructor(document: Document, open: () => void) {
    this.#document = document;
    this.#open = open;
  }

  /**
   * @param close Closes the menu.
   * @returns The button of the item.
   */
  public render(close: () => void): HTMLElement {
    const button = this.#document.createElement('button');
    button.setAttribute('type', 'button');
    button.setAttribute('role', 'menuitem');
    button.setAttribute(MENU_ITEM_ATTRIBUTE, this.id);
    button.setAttribute('title', ARCHIVE_TITLE);
    button.append(ArchiveIcon.create(this.#document), this.#label());
    button.addEventListener('click', () => {
      close();
      this.#open();
    });
    return button;
  }

  #label(): HTMLElement {
    const label = this.#document.createElement('span');
    label.textContent = 'Archive';
    return label;
  }
}
