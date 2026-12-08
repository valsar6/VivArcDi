import type { AddressAction } from './AddressAction.js';

export const ACTION_ATTRIBUTE = 'data-vivarcdi-address-action';

export class AddressButton {
  #element: HTMLButtonElement;
  #action: AddressAction;

  /**
   * One `button` of the group: labelled, reachable by keyboard, running its action on a click and never taking focus from a mouse press.
   *
   * @param document The document of Vivaldi's browser window.
   * @param action What the button says, shows and does.
   */
  constructor(document: Document, action: AddressAction) {
    this.#action = action;
    this.#element = document.createElement('button');
    this.#element.setAttribute('type', 'button');
    this.#element.setAttribute('aria-label', action.label);
    this.#element.setAttribute('title', action.label);
    this.#element.setAttribute(ACTION_ATTRIBUTE, action.id);
    Object.entries(action.attributes ?? {}).forEach(([name, value]) => this.#element.setAttribute(name, value));
    this.#element.innerHTML = action.icon;
    this.#element.addEventListener('mousedown', (event) => event.preventDefault());
    this.#element.addEventListener('click', (event) => void action.run(this.#element, event.detail === 0));
  }

  /**
   * @returns The `button` element.
   */
  public get element(): HTMLButtonElement {
    return this.#element;
  }

  /**
   * Turns the button off while the active tab has no address, when its action needs one.
   *
   * @param available True when the active tab has an address.
   */
  public setAddressAvailable(available: boolean): void {
    this.#element.disabled = this.#action.needsAddress && !available;
  }
}
