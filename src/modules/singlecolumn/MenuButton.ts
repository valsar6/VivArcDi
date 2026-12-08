import { MENU_ITEM_ATTRIBUTE } from '../../shared/library/LibraryEntries.js';

export interface MenuButtonOptions {
  id: string;
  label: string;
  icon?: Element;
  checked?: boolean;
  disabledReason?: string;
  run: () => void;
}

export class MenuButton {
  /**
   * A button of a bottom menu, with its icon, its label and, for a panel, the mark that shows it is
   * open. A button with a `disabledReason` says why it does nothing and ignores the pointer.
   *
   * @param document The browser window document.
   * @param options What it shows and does.
   * @returns The button.
   */
  public static create(document: Document, options: MenuButtonOptions): HTMLButtonElement {
    const button = document.createElement('button');
    button.setAttribute('type', 'button');
    button.setAttribute(MENU_ITEM_ATTRIBUTE, options.id);
    button.setAttribute('role', options.checked === undefined ? 'menuitem' : 'menuitemcheckbox');
    if (options.checked !== undefined) {
      button.setAttribute('aria-checked', String(options.checked));
    }
    if (options.icon !== undefined) {
      button.append(options.icon);
    }
    const label = document.createElement('span');
    label.textContent = options.label;
    button.append(label);
    if (options.disabledReason !== undefined) {
      button.setAttribute('aria-disabled', 'true');
      button.setAttribute('title', options.disabledReason);
      return button;
    }
    button.addEventListener('click', () => options.run());
    return button;
  }
}
