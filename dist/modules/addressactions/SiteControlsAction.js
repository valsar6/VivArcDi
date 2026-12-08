import { AddressIcons } from "./AddressIcons.js";
class SiteControlsAction {
  id = "siteControls";
  label = "Site controls";
  icon = AddressIcons.siteControls;
  needsAddress = true;
  #find;
  #window;
  /**
   * Opens the site controls panel in its popup window, under the button that was clicked.
   *
   * @param find Finds the native site info button, without which the action does nothing.
   * @param window The popup window of the panel.
   */
  constructor(find, window) {
    this.#find = find;
    this.#window = window;
  }
  /**
   * Opens or closes the popup window, if the native button is still there.
   *
   * @param anchor The button that was clicked.
   * @param byKeyboard True when the keyboard activated it.
   */
  run(anchor, byKeyboard) {
    if (this.#find() !== null) {
      this.#window.toggle(anchor, byKeyboard);
    }
  }
}
export {
  SiteControlsAction
};
