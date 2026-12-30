import { AddressIcons } from "../AddressIcons.js";
const ADDRESS_EDIT_SEARCH_ATTRIBUTE = "data-vivarcdi-address-edit-search";
class AddressEditSearchIcon {
  #parent;
  #icon;
  /**
   * The search icon that starts the row of the address panel: a drawing of ours in the native field.
   *
   * @param document The document that creates the icon.
   * @param parent The native field that receives the icon.
   */
  constructor(document, parent) {
    const icon = document.createElement("span");
    icon.setAttribute("aria-hidden", "true");
    icon.setAttribute(ADDRESS_EDIT_SEARCH_ATTRIBUTE, "");
    icon.innerHTML = AddressIcons.search;
    this.#parent = parent;
    this.#icon = icon;
  }
  start() {
    this.#parent.append(this.#icon);
  }
  stop() {
    this.#icon.remove();
  }
}
export {
  ADDRESS_EDIT_SEARCH_ATTRIBUTE,
  AddressEditSearchIcon
};
