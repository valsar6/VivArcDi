import { nativeClick } from "./NativeClick.js";
import { AddressIcons } from "./AddressIcons.js";
class SiteControlsAction {
  id = "siteControls";
  label = "Site controls";
  icon = AddressIcons.siteControls;
  needsAddress = true;
  #find;
  /**
   * Opens the site info popup of Vivaldi by pressing its native button.
   *
   * @param find Finds the native button that listens to the pointer.
   */
  constructor(find) {
    this.#find = find;
  }
  /**
   * Presses the native button, if it is still there.
   */
  run() {
    const native = this.#find();
    if (native !== null) {
      nativeClick(native);
    }
  }
}
export {
  SiteControlsAction
};
