import { nativeClick } from "../NativeClick.js";
import { PANEL_REASONS, PANEL_TEXTS } from "./PanelTexts.js";
const MISSING_BUTTON = "the CaptureImages button";
class CapturePageAction {
  id = "capture";
  #find;
  #close;
  /**
   * Opens Vivaldi's capture by pressing the button of its status bar.
   *
   * @param find Finds that button, null while the status bar is hidden or an overlay.
   * @param close Closes the panel, before the press.
   */
  constructor(find, close) {
    this.#find = find;
    this.#close = close;
  }
  /**
   * @returns The name of the button.
   */
  label() {
    return PANEL_TEXTS.capture;
  }
  /**
   * @returns Why there is nothing to press, or null.
   */
  unavailable() {
    return this.#find() === null ? { tooltip: PANEL_REASONS.noStatusBar, missing: MISSING_BUTTON } : null;
  }
  /**
   * Closes the panel first, so that it is not on screen when the selection opens.
   *
   * @returns `stay`: the panel is closed already.
   */
  run() {
    const target = this.#find();
    if (target !== null) {
      this.#close();
      nativeClick(target);
    }
    return "stay";
  }
}
export {
  CapturePageAction
};
