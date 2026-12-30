import { AddressIcons } from '../AddressIcons.js';

export const ADDRESS_EDIT_SEARCH_ATTRIBUTE = 'data-vivarcdi-address-edit-search';

export class AddressEditSearchIcon {
  readonly #parent: Element;
  readonly #icon: HTMLElement;

  /**
   * The search icon that starts the row of the address panel: a drawing of ours in the native field.
   *
   * @param document The document that creates the icon.
   * @param parent The native field that receives the icon.
   */
  constructor(document: Document, parent: Element) {
    const icon = document.createElement('span');
    icon.setAttribute('aria-hidden', 'true');
    icon.setAttribute(ADDRESS_EDIT_SEARCH_ATTRIBUTE, '');
    icon.innerHTML = AddressIcons.search;
    this.#parent = parent;
    this.#icon = icon;
  }

  public start(): void {
    this.#parent.append(this.#icon);
  }

  public stop(): void {
    this.#icon.remove();
  }
}
