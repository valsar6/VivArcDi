import { Module } from "../../core/boot/Module.js";
import { watchSubtree } from "../../core/dom/KeptElement.js";
import { Toast } from "../../core/dom/Toast.js";
import { FrameTask } from "../../core/support/FrameTask.js";
import { AddressActionSet } from "./AddressActionSet.js";
import { AddressActionBar } from "./AddressActionBar.js";
import { ADDRESS_ACTIONS_OPTIONS } from "./AddressActionsOptions.js";
import { AddressState } from "./AddressState.js";
import { FloatingPopup } from "./FloatingPopup.js";
import { PopupWindows } from "./popups/PopupWindows.js";
class AddressActions extends Module {
  static id = "address-actions";
  static privateWindows = "allowed";
  static options = ADDRESS_ACTIONS_OPTIONS;
  #bar = null;
  #floating = null;
  #set = null;
  #state = null;
  #toast = null;
  #task = null;
  #unwatch = null;
  #unwatchTabs = null;
  /**
   * Draws the copy link and site controls buttons at the right of the address field of the tab bar.
   * A button that cannot work is left out, and site controls joins when Vivaldi draws its native
   * button. Without `chrome.tabs` the module stays off.
   *
   * @param context What the module may use.
   */
  async start(context) {
    const { document, selectors, tabs, logger, options } = context;
    if (!tabs.available) {
      logger.warn("chrome.tabs is missing: the address buttons are off");
      return;
    }
    if (!options.copyLink && !options.siteControls && !options.extensionShortcut && !options.addressEdit) {
      return;
    }
    const root = document.querySelector(selectors.get("browser")) ?? document.body;
    const toast = new Toast({ document, parent: root, durationMs: options.toastMs });
    const set = new AddressActionSet(context, toast, new PopupWindows(), root);
    this.#set = set;
    await set.refresh();
    const bar = new AddressActionBar({
      document,
      parent: () => document.querySelector(selectors.get("addressFieldBox")),
      root,
      actions: set.current()
    });
    this.#bar = bar;
    this.#toast = toast;
    this.#task = new FrameTask(() => void this.#refresh(set));
    this.#unwatch = watchSubtree()(root, () => this.#task?.request());
    this.#unwatchTabs = this.#followTabs(tabs, set);
    this.#state = new AddressState(tabs, (hasAddress) => bar.setAddressAvailable(hasAddress));
    bar.start();
    set.start();
    this.#floating = new FloatingPopup({
      document,
      root,
      popup: selectors.get("bookmarkPopup"),
      container: () => document.querySelector(selectors.get("tabsContainer"))
    });
    this.#floating.start();
    await this.#state.start();
  }
  /**
   * Removes the buttons, the toast and the listeners.
   */
  stop() {
    this.#unwatch?.();
    this.#unwatchTabs?.();
    this.#task?.cancel();
    this.#state?.stop();
    this.#removeParts();
    this.#forget();
  }
  #removeParts() {
    this.#set?.stop();
    this.#floating?.stop();
    this.#bar?.stop();
    this.#toast?.remove();
  }
  #forget() {
    this.#unwatch = null;
    this.#unwatchTabs = null;
    this.#task = null;
    this.#state = null;
    this.#bar = null;
    this.#floating = null;
    this.#set = null;
    this.#toast = null;
  }
  #followTabs(tabs, set) {
    try {
      return tabs.onActivated(() => void this.#refresh(set));
    } catch {
      return () => void 0;
    }
  }
  async #refresh(set) {
    await set.refresh();
    this.#redraw(set.current());
  }
  #redraw(actions) {
    const same = this.#bar?.actionIds().join() === actions.map((action) => action.id).join();
    if (!same) {
      this.#bar?.replaceActions(actions);
    }
  }
}
export {
  AddressActions
};
