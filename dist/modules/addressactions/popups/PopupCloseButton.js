const POPUP_CLOSE_ATTRIBUTE = "data-vivarcdi-popup-close";
const CLOSE_LABEL = "Close";
const CLOSE_SIZE = 24;
const CLOSE_INSET = 4;
class PopupCloseButton {
  /**
   * The close control of a popup window: a sibling overlay in the browser root, never inside Vivaldi's node.
   *
   * @param document The document that creates the button.
   * @param parent The browser root that receives the button, where the style rule reaches it.
   * @param close Called when the button is pressed, by pointer or by keyboard.
   * @param stateAttribute The attribute that carries the animation state, shared with the popup node.
   */
  constructor(document, parent, close, stateAttribute) {
    this.stateAttribute = stateAttribute;
    const button = document.createElement("button");
    button.setAttribute("type", "button");
    button.setAttribute("aria-label", CLOSE_LABEL);
    button.setAttribute(POPUP_CLOSE_ATTRIBUTE, "");
    button.setAttribute(stateAttribute, "entering");
    button.addEventListener("click", close);
    parent.append(button);
    this.#button = button;
    this.#closeHandler = close;
  }
  stateAttribute;
  #button;
  #closeHandler;
  /**
   * Puts the button at the top right corner of the placed popup.
   *
   * @param rect The rectangle of the popup after its placement.
   */
  place(rect) {
    this.#button.style.setProperty("top", `${rect.top + CLOSE_INSET}px`);
    this.#button.style.setProperty("left", `${rect.right - CLOSE_SIZE - CLOSE_INSET}px`);
  }
  /**
   * Shows the button, with the same animation rule as the popup.
   */
  settle() {
    this.#button.setAttribute(this.stateAttribute, "open");
  }
  /**
   * Removes the button and its listener.
   */
  remove() {
    this.#button.removeEventListener("click", this.#closeHandler);
    this.#button.remove();
  }
}
export {
  POPUP_CLOSE_ATTRIBUTE,
  PopupCloseButton
};
