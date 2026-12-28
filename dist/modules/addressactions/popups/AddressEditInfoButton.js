import { AddressIcons } from "../AddressIcons.js";
const ADDRESS_EDIT_INFO_ATTRIBUTE = "data-vivarcdi-address-edit-info";
const INFO_LABEL = "Site information";
class AddressEditInfoButton {
  #parent;
  #button;
  #onOpen;
  /**
   * The info icon of the address panel: a button of ours in the native field that opens the site settings.
   *
   * @param document The document that creates the button.
   * @param parent The native field that receives the button.
   * @param open Called when the button is clicked.
   */
  constructor(document, parent, open) {
    const button = document.createElement("button");
    button.setAttribute("type", "button");
    button.setAttribute("aria-label", INFO_LABEL);
    button.setAttribute("title", INFO_LABEL);
    button.setAttribute(ADDRESS_EDIT_INFO_ATTRIBUTE, "");
    button.innerHTML = AddressIcons.info;
    this.#parent = parent;
    this.#button = button;
    this.#onOpen = open;
  }
  start() {
    this.#button.addEventListener("mousedown", this.#cancelPress);
    this.#button.addEventListener("click", this.#press);
    this.#parent.append(this.#button);
  }
  stop() {
    this.#button.removeEventListener("mousedown", this.#cancelPress);
    this.#button.removeEventListener("click", this.#press);
    this.#button.remove();
  }
  #cancelPress = (event) => {
    event.preventDefault();
  };
  #press = () => {
    this.#onOpen();
  };
}
export {
  ADDRESS_EDIT_INFO_ATTRIBUTE,
  AddressEditInfoButton
};
