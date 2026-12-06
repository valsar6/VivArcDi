import { LabelIcon } from "./LabelIcon.js";
import { button, HEADER_ATTRIBUTE, make, REFRESH_ATTRIBUTE, RESET_ATTRIBUTE, TAB_ATTRIBUTE, TITLE_ATTRIBUTE } from "./PickerDom.js";
const TAB_LABELS = { emoji: "Emoji", icons: "Icons" };
const TRASH_PATH = "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6";
class PickerHeader {
  /**
   * Builds the row on top of the popover: the tab buttons or the title, the Refresh favicon button
   * and the Reset button.
   *
   * @param document The browser window document.
   * @param options What the row shows.
   * @param choose Called with `{ refresh: true }` or `{ reset: true }`.
   * @returns The header element.
   */
  static create(document, options, choose) {
    const header = make(document, "div", { [HEADER_ATTRIBUTE]: "" });
    header.append(...PickerHeader.#leading(document, options));
    if (options.refresh) {
      header.append(button(document, "Refresh favicon", { [REFRESH_ATTRIBUTE]: "" }, () => choose({ refresh: true })));
    }
    if (options.resettable) {
      header.append(PickerHeader.#reset(document, options.title !== void 0, choose));
    }
    return header;
  }
  static #leading(document, { tabs, title, show }) {
    if (title !== void 0) {
      return [Object.assign(make(document, "span", { [TITLE_ATTRIBUTE]: "" }), { textContent: title })];
    }
    return tabs.map((name) => Object.assign(button(document, TAB_LABELS[name], { [TAB_ATTRIBUTE]: name }, () => show(name)), { textContent: TAB_LABELS[name] }));
  }
  static #reset(document, asTrash, choose) {
    const reset = button(document, "Reset", { [RESET_ATTRIBUTE]: "" }, () => choose({ reset: true }));
    if (asTrash) {
      reset.append(LabelIcon.glyph(document, TRASH_PATH));
      return reset;
    }
    return Object.assign(reset, { textContent: "Reset" });
  }
}
export {
  PickerHeader
};
