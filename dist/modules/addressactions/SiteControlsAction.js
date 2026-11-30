import { AddressIcons } from "./AddressIcons.js";
class SiteControlsAction {
  id = "siteControls";
  label = "Site controls";
  icon = AddressIcons.siteControls;
  needsAddress = true;
  #find;
  #window;
  /**
   * Opens the site info popup of Vivaldi in its popup window, under the button that was clicked.
   *
   * @param find Finds the native button that listens to the pointer.
   * @param window The popup window of the site info popup.
   */
  constructor(find, window) {
    this.#find = find;
    this.#window = window;
  }
  /**
   * Opens or closes the popup window, if the native button is still there.
   *
   * @param anchor The button that was clicked.
   */
  run(anchor) {
    if (this.#find() !== null) {
      this.#window.toggle(anchor);
    }
  }
}
export {
  SiteControlsAction
};
