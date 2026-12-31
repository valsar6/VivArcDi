import { PopupWindow } from "./PopupWindow.js";
import { SiteControlsPlacer } from "./SiteControlsPlacer.js";
class SiteControlsPopupWindow extends PopupWindow {
  #parts;
  #view = null;
  #button = null;
  #stopTabs = null;
  #byKeyboard = false;
  #dismissed = false;
  #focusAfterPage = null;
  /**
   * The site controls panel: the popup window whose node is our own. The focus goes back to the button
   * only when the keyboard opened the panel and Escape or the button closes it; after a pointer opening no
   * focus is left on the button, which would keep a narrow bar expanded.
   *
   * @param dependencies What every popup window needs.
   * @param parts How to build the panel and how to follow the active tab.
   */
  constructor(dependencies, parts) {
    super(dependencies);
    this.#parts = parts;
  }
  /**
   * Closes the panel when it is open, opens it otherwise.
   *
   * @param anchor The Site controls button.
   * @param byKeyboard True when the keyboard activated the button.
   */
  toggle(anchor, byKeyboard = false) {
    if (this.isOpen()) {
      this.#dismissed = true;
    } else {
      this.#byKeyboard = byKeyboard;
    }
    super.toggle(anchor);
  }
  /**
   * Opens the panel and gives the focus to its first control after a keyboard activation, to the panel
   * itself otherwise.
   *
   * @param anchor The Site controls button.
   */
  open(anchor) {
    if (this.isOpen()) return;
    super.open(anchor);
    if (this.#byKeyboard) {
      this.#view?.focusFirst();
    } else {
      this.#view?.focusPanel();
    }
  }
  get kind() {
    return "controls";
  }
  get closeControl() {
    return false;
  }
  reveal(anchor) {
    const view = this.#parts.create(() => this.#closeFrom(view), anchor);
    this.#view = view;
    this.#button = anchor;
    this.dependencies.root.append(view.element);
    this.dependencies.document.addEventListener("keydown", this.#onKeydown, true);
    this.#stopTabs = this.#parts.onTabActivated(() => this.close());
    view.start();
  }
  find() {
    const element = this.#view?.element;
    return element?.isConnected === true ? element : null;
  }
  createPlacer(node, anchor) {
    const { document, side } = this.dependencies;
    return new SiteControlsPlacer(node, anchor, document, side);
  }
  dismiss() {
    this.#view?.element.remove();
  }
  onPageFocus() {
    const focused = this.#focusAfterPage;
    if (focused !== null && focused.isConnected) {
      this.#focusAfterPage = null;
      focused.focus({ preventScroll: true });
      return;
    }
    super.onPageFocus();
  }
  releaseContent() {
    const view = this.#view;
    const button = this.#button;
    const byKeyboard = this.#byKeyboard;
    const dismissed = this.#dismissed;
    this.#view = null;
    this.#button = null;
    this.#byKeyboard = false;
    this.#dismissed = false;
    this.#focusAfterPage = null;
    this.dependencies.document.removeEventListener("keydown", this.#onKeydown, true);
    this.#stopTabs?.();
    this.#stopTabs = null;
    view?.stop();
    view?.element.remove();
    if (button !== null) this.#settleFocus(button, byKeyboard, dismissed);
  }
  #settleFocus(button, byKeyboard, dismissed) {
    if (!byKeyboard) {
      if (this.dependencies.document.activeElement === button) button.blur();
    } else if (dismissed && button.isConnected) {
      button.focus({ preventScroll: true });
    }
  }
  #closeFrom(view) {
    if (this.#view === view) this.close();
  }
  #rememberInnerFocus() {
    const focused = this.dependencies.document.activeElement;
    const body = this.dependencies.document.body;
    this.#focusAfterPage = focused !== null && focused !== body ? focused : null;
  }
  #onKeydown = (event) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    event.stopPropagation();
    if (this.#view?.dismissInner() === true) {
      this.#rememberInnerFocus();
      return;
    }
    this.#dismissed = true;
    this.close();
  };
}
export {
  SiteControlsPopupWindow
};
