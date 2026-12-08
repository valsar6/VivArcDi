const ACTION_ATTRIBUTE = "data-vivarcdi-address-action";
class AddressButton {
  #element;
  #action;
  /**
   * One `button` of the group: labelled, reachable by keyboard, running its action on a click and never taking focus from a mouse press.
   *
   * @param document The document of Vivaldi's browser window.
   * @param action What the button says, shows and does.
   */
  constructor(document, action) {
    this.#action = action;
    this.#element = document.createElement("button");
    this.#element.setAttribute("type", "button");
    this.#element.setAttribute("aria-label", action.label);
    this.#element.setAttribute("title", action.label);
    this.#element.setAttribute(ACTION_ATTRIBUTE, action.id);
    Object.entries(action.attributes ?? {}).forEach(([name, value]) => this.#element.setAttribute(name, value));
    this.#element.innerHTML = action.icon;
    this.#element.addEventListener("mousedown", (event) => event.preventDefault());
    this.#element.addEventListener("click", (event) => void action.run(this.#element, event.detail === 0));
  }
  /**
   * @returns The `button` element.
   */
  get element() {
    return this.#element;
  }
  /**
   * Turns the button off while the active tab has no address, when its action needs one.
   *
   * @param available True when the active tab has an address.
   */
  setAddressAvailable(available) {
    this.#element.disabled = this.#action.needsAddress && !available;
  }
}
export {
  ACTION_ATTRIBUTE,
  AddressButton
};
