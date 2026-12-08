import { MENU_ITEM_ATTRIBUTE } from "../../shared/library/LibraryEntries.js";
class MenuButton {
  /**
   * A button of a bottom menu, with its icon, its label and, for a panel, the mark that shows it is
   * open. A button with a `disabledReason` says why it does nothing and ignores the pointer.
   *
   * @param document The browser window document.
   * @param options What it shows and does.
   * @returns The button.
   */
  static create(document, options) {
    const button = document.createElement("button");
    button.setAttribute("type", "button");
    button.setAttribute(MENU_ITEM_ATTRIBUTE, options.id);
    button.setAttribute("role", options.checked === void 0 ? "menuitem" : "menuitemcheckbox");
    if (options.checked !== void 0) {
      button.setAttribute("aria-checked", String(options.checked));
    }
    if (options.icon !== void 0) {
      button.append(options.icon);
    }
    const label = document.createElement("span");
    label.textContent = options.label;
    button.append(label);
    if (options.disabledReason !== void 0) {
      button.setAttribute("aria-disabled", "true");
      button.setAttribute("title", options.disabledReason);
      return button;
    }
    button.addEventListener("click", () => options.run());
    return button;
  }
}
export {
  MenuButton
};
