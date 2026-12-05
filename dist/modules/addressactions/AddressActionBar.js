import { KeptElement } from "../../core/dom/KeptElement.js";
import { AddressButton } from "./AddressButton.js";
const GROUP_ATTRIBUTE = "data-vivarcdi-address-actions";
const drawingOf = (actions) => JSON.stringify(actions.map(({ id, attributes }) => [id, attributes ?? {}]));
class AddressActionBar {
  #document;
  #group;
  #buttons = [];
  #actions = [];
  #kept;
  #available = true;
  /**
   * The group of buttons in the address field. One kept element holds all the buttons, so Vivaldi
   * rebuilding the field puts back one group, once per frame.
   *
   * @param dependencies Where the group goes, what to watch and the buttons to draw.
   */
  constructor({ document, parent, root, actions, timing, watch }) {
    this.#document = document;
    this.#group = document.createElement("span");
    this.#group.setAttribute(GROUP_ATTRIBUTE, "");
    this.replaceActions(actions);
    this.#kept = new KeptElement(this.#group, {
      parent,
      root,
      ...timing === void 0 ? {} : { timing },
      ...watch === void 0 ? {} : { watch }
    });
  }
  /**
   * Draws the buttons again for another set of actions, keeping the group where it is.
   *
   * @param actions The actions to draw, in order.
   */
  replaceActions(actions) {
    this.#buttons.forEach((button) => button.element.remove());
    this.#actions = actions;
    this.#buttons = actions.map((action) => new AddressButton(this.#document, action));
    this.#group.append(...this.#buttons.map((button) => button.element));
    this.setAddressAvailable(this.#available);
  }
  /**
   * @param actions The actions to compare with the drawn ones.
   * @returns Whether the drawn actions have the same ids and attributes, in the same order.
   */
  shows(actions) {
    return drawingOf(actions) === drawingOf(this.#actions);
  }
  /**
   * Draws the group and keeps it in the field.
   */
  start() {
    this.#kept.start();
  }
  /**
   * Turns off the buttons that need an address while the active tab has none.
   *
   * @param available True when the active tab has an address.
   */
  setAddressAvailable(available) {
    this.#available = available;
    this.#buttons.forEach((button) => button.setAddressAvailable(available));
  }
  /**
   * Removes the group.
   */
  stop() {
    this.#kept.stop();
  }
}
export {
  AddressActionBar,
  GROUP_ATTRIBUTE
};
