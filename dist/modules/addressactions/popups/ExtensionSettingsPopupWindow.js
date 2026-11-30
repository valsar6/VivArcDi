import { nativeClick } from "../NativeClick.js";
import { ExtensionPopupTransform } from "./ExtensionPopupTransform.js";
import { PopupWindow } from "./PopupWindow.js";
const NO_POPUP_NOTICE = "This extension has no popup";
class ExtensionPopupPlacer {
  #transform;
  constructor(node, anchor, document, dependencies) {
    this.#transform = new ExtensionPopupTransform({
      node,
      anchor: () => anchor.getBoundingClientRect(),
      window: () => ({ width: document.documentElement.clientWidth, height: document.documentElement.clientHeight }),
      side: dependencies.side()
    });
  }
  place() {
    this.#transform.place();
  }
  release() {
    this.#transform.release();
  }
}
class ExtensionSettingsPopupWindow extends PopupWindow {
  #parts;
  /**
   * The popup of an extension, left where Vivaldi puts it and moved under the shortcut that opened it.
   *
   * @param dependencies What every popup window needs.
   * @param parts How to find the native button, the native popup and the tab strip.
   */
  constructor(dependencies, parts) {
    super(dependencies);
    this.#parts = parts;
  }
  get kind() {
    return "extension";
  }
  missingNotice = NO_POPUP_NOTICE;
  reveal() {
    this.#press(this.#parts.button(), "the extension toolbar button is gone: the popup cannot open");
  }
  find() {
    return this.#parts.popup();
  }
  createPlacer(node, anchor) {
    return new ExtensionPopupPlacer(node, anchor, this.dependencies.document, this.dependencies);
  }
  dismiss() {
    this.#press(this.#parts.tabStrip(), "the tab strip is gone: the extension popup cannot be asked to close");
  }
  #press(target, missing) {
    if (target === null) {
      throw new Error(missing);
    }
    nativeClick(target);
  }
}
export {
  ExtensionSettingsPopupWindow,
  NO_POPUP_NOTICE
};
