import { KeptElement } from "../../core/dom/KeptElement.js";
import { LibraryIcon } from "./LibraryIcon.js";
const LIBRARY_FOOTER_ATTRIBUTE = "data-vivarcdi-library-footer";
const LIBRARY_BUTTON_ATTRIBUTE = "data-vivarcdi-library";
const LIBRARY_LABEL = "Library";
class LibraryButton {
  #element;
  #kept;
  /**
   * The button that opens the Library menu: a footer owned by VivArcDi at the end of the tab bar,
   * after the tab list, with the books icon in the place of the Archive icon. It is put back at the
   * end when Vivaldi rebuilds the tab bar.
   *
   * @param document The browser window document.
   * @param containerSelector Selector of the element the footer ends, `#tabs-container`.
   * @param onToggle What a press does, with the button itself as the anchor.
   * @param placement The watched root, and the watcher and frame scheduling replaceable in tests.
   */
  constructor(document, containerSelector, onToggle, placement) {
    const footer = document.createElement("div");
    footer.setAttribute(LIBRARY_FOOTER_ATTRIBUTE, "");
    const button = document.createElement("button");
    button.setAttribute("type", "button");
    button.setAttribute(LIBRARY_BUTTON_ATTRIBUTE, "");
    button.setAttribute("aria-label", LIBRARY_LABEL);
    button.setAttribute("title", LIBRARY_LABEL);
    button.setAttribute("aria-haspopup", "menu");
    button.setAttribute("aria-expanded", "false");
    button.append(LibraryIcon.create(document));
    button.addEventListener("click", () => onToggle(button));
    footer.append(button);
    this.#element = button;
    this.#kept = new KeptElement(footer, { ...placement, parent: () => document.querySelector(containerSelector) });
  }
  /**
   * @returns The button the menu is anchored to.
   */
  get element() {
    return this.#element;
  }
  /**
   * Shows the footer.
   */
  start() {
    this.#kept.start();
  }
  /**
   * Removes the footer.
   */
  stop() {
    this.#kept.stop();
  }
}
export {
  LIBRARY_BUTTON_ATTRIBUTE,
  LIBRARY_FOOTER_ATTRIBUTE,
  LIBRARY_LABEL,
  LibraryButton
};
