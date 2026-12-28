class PanelDom {
  /**
   * @param document The browser window document.
   * @param className The class of the element, for the stylesheet.
   * @param attributes Attributes to set.
   * @returns A new `div`.
   */
  static box(document, className, attributes = {}) {
    return PanelDom.#marked(document.createElement("div"), className, attributes);
  }
  /**
   * @param document The browser window document.
   * @param className The class of the element, for the stylesheet.
   * @param label What a screen reader says, also shown as its tooltip.
   * @param run Called on a click.
   * @returns A new button that never submits.
   */
  static button(document, className, label, run) {
    const button = document.createElement("button");
    PanelDom.#marked(button, className, { type: "button", "aria-label": label, title: label });
    button.addEventListener("click", run);
    return button;
  }
  static #marked(element, className, attributes) {
    element.className = className;
    Object.entries(attributes).forEach(([name, value]) => element.setAttribute(name, value));
    return element;
  }
}
export {
  PanelDom
};
