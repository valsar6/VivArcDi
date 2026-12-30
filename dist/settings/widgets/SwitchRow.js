const CHECKED_ATTRIBUTE = "aria-checked";
const ROW_ATTRIBUTE = "data-vivarcdi-row";
class SwitchRow {
  static #notes = /* @__PURE__ */ new WeakMap();
  /**
   * Draws a row with the label and the explanation at the left and a switch at the right. A click on the
   * switch or on the text flips it and reports the new value once; a disabled row ignores both and shows
   * its reason in place of the explanation.
   *
   * @param host Element that receives the row.
   * @param options The texts, the state and what a change does.
   * @returns The switch, so the caller can set it back with `setChecked` when a save fails.
   */
  static render(host, options) {
    const document = host.ownerDocument;
    const row = SwitchRow.#element(document, "div", ROW_ATTRIBUTE);
    const text = SwitchRow.#element(document, "div", "data-vivarcdi-row-text");
    const label = SwitchRow.#element(document, "span", "data-vivarcdi-label", options.label);
    const note = SwitchRow.#element(document, "small", "data-vivarcdi-explanation", options.reason ?? options.explanation);
    const toggle = SwitchRow.#element(document, "button", "data-vivarcdi-switch");
    toggle.setAttribute("type", "button");
    toggle.setAttribute("role", "switch");
    toggle.setAttribute(CHECKED_ATTRIBUTE, String(options.checked));
    toggle.toggleAttribute("disabled", options.disabled === true);
    toggle.append(SwitchRow.#element(document, "span", "data-vivarcdi-knob"));
    text.append(label, note);
    row.append(...options.icon === void 0 ? [] : [options.icon], text, toggle);
    row.addEventListener("click", () => SwitchRow.#flip(toggle, options));
    SwitchRow.#notes.set(toggle, { note, explanation: options.explanation });
    host.append(row);
    return toggle;
  }
  /**
   * Replaces the explanation line of a row with a message, or puts the explanation back when the message is empty.
   *
   * @param toggle The element returned by `render`.
   * @param message The text to show; empty to show the explanation again.
   */
  static setNote(toggle, message) {
    const parts = SwitchRow.#notes.get(toggle);
    if (parts !== void 0) {
      parts.note.textContent = message === "" ? parts.explanation : message;
    }
  }
  /**
   * Sets a switch to a state without reporting it.
   *
   * @param toggle The element returned by `render`.
   * @param checked The state to show.
   */
  static setChecked(toggle, checked) {
    toggle.setAttribute(CHECKED_ATTRIBUTE, String(checked));
  }
  static #flip(toggle, options) {
    if (toggle.hasAttribute("disabled")) {
      return;
    }
    const checked = toggle.getAttribute(CHECKED_ATTRIBUTE) !== "true";
    SwitchRow.setChecked(toggle, checked);
    options.onChange(checked);
  }
  static #element(document, tag, mark, text = "") {
    const element = document.createElement(tag);
    element.setAttribute(mark, "");
    element.textContent = text;
    return element;
  }
}
export {
  ROW_ATTRIBUTE,
  SwitchRow
};
