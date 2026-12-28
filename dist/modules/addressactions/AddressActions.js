import { Module } from "../../core/boot/Module.js";
import { watchSubtree } from "../../core/dom/KeptElement.js";
import { Toast } from "../../core/dom/Toast.js";
import { FrameTask } from "../../core/support/FrameTask.js";
import { AddressActionSet } from "./AddressActionSet.js";
import { AddressActionBar } from "./AddressActionBar.js";
import { ADDRESS_ACTIONS_OPTIONS } from "./AddressActionsOptions.js";
import { AddressState } from "./AddressState.js";
import { FloatingPopup } from "./FloatingPopup.js";
import { NATIVE_PAGE_BUTTON_POPUP, NativePageButtons } from "./NativePageButtons.js";
import { NativePopupEscape } from "./NativePopupEscape.js";
import { WindowIdentity } from "./WindowIdentity.js";
class AddressActions extends Module {
  static id = "address-actions";
  static privateWindows = "allowed";
  static options = ADDRESS_ACTIONS_OPTIONS;
  #bar = null;
  #escapes = [];
  #floating = null;
  #nativeFloating = null;
  #pageButtons = null;
  #set = null;
  #state = null;
  #toast = null;
  #task = null;
  #unwatch = null;
  #unwatchTabs = null;
  /**
   * Draws the pinned extensions, copy link and site controls buttons at the right of the address field
   * of the tab bar, and hides Vivaldi's page buttons of that field. A button that cannot work is left
   * out, and site controls joins when Vivaldi draws its native button. Without `chrome.tabs` the
   * module stays off.
   *
   * @param context What the module may use.
   */
  async start(context) {
    const { document, selectors, tabs, logger, options } = context;
    if (!tabs.available) {
      logger.warn("chrome.tabs is missing: the address buttons are off");
      return;
    }
    if (!options.copyLink && !options.siteControls && !options.extensionShortcut && !options.translate && !options.addressEdit) {
      return;
    }
    const root = document.querySelector(selectors.get("browser")) ?? document.body;
    this.#task = new FrameTask(() => this.#redraw());
    this.#startPageButtons(context, root);
    const set = await this.#createSet(context, root);
    const bar = new AddressActionBar({
      document,
      parent: () => document.querySelector(selectors.get("addressFieldBox")),
      root,
      actions: set.current()
    });
    this.#bar = bar;
    this.#unwatch = watchSubtree()(root, () => this.#task?.request());
    this.#unwatchTabs = this.#followTabs(tabs, set);
    this.#state = new AddressState(tabs, (tab) => {
      bar.setAddressAvailable(Boolean(tab?.url || tab?.pendingUrl));
      set.setActiveTab(tab);
      this.#redraw();
    });
    bar.start();
    set.start();
    this.#startPageParts(context, root);
    await this.#state.start();
  }
  /**
   * Removes the buttons, the toast, the marks and the listeners.
   */
  stop() {
    this.#unwatch?.();
    this.#unwatchTabs?.();
    this.#task?.cancel();
    this.#state?.stop();
    this.#removeParts();
    this.#forget();
  }
  async #createSet(context, root) {
    const { document, windows, logger, options } = context;
    const asks = options.siteControls || options.extensionShortcut;
    const window = asks ? await WindowIdentity.read(windows, logger) : new WindowIdentity(true);
    this.#toast = new Toast({ document, parent: root, durationMs: options.toastMs });
    const changed = () => this.#redraw();
    const set = new AddressActionSet({ context, toast: this.#toast, root, window, changed });
    this.#set = set;
    await set.refresh();
    return set;
  }
  #startPageButtons({ document, selectors }, root) {
    this.#pageButtons = new NativePageButtons({
      document,
      root,
      items: selectors.get("addressFieldItems"),
      changed: () => this.#task?.request()
    });
    this.#pageButtons.start();
  }
  #startPageParts({ document, selectors }, root) {
    const container = () => document.querySelector(selectors.get("tabsContainer"));
    this.#floating = new FloatingPopup({
      document,
      root,
      popup: selectors.get("bookmarkPopup"),
      container
    });
    this.#nativeFloating = new FloatingPopup({
      document,
      root,
      popup: NATIVE_PAGE_BUTTON_POPUP,
      container
    });
    this.#floating.start();
    this.#nativeFloating.start();
    this.#escapes = [
      new NativePopupEscape({
        document,
        popup: selectors.get("siteInfoPopup"),
        button: selectors.get("siteInfoButton"),
        owned: (popup) => this.#set?.windowOwning(popup) ?? null
      }),
      new NativePopupEscape({
        document,
        popup: selectors.get("bookmarkPopup"),
        button: selectors.get("bookmarkButton")
      })
    ];
    this.#escapes.forEach((escape) => escape.start());
  }
  #removeParts() {
    this.#set?.stop();
    this.#escapes.forEach((escape) => escape.stop());
    this.#floating?.stop();
    this.#nativeFloating?.stop();
    this.#pageButtons?.stop();
    this.#bar?.stop();
    this.#toast?.remove();
  }
  #forget() {
    this.#unwatch = null;
    this.#unwatchTabs = null;
    this.#task = null;
    this.#state = null;
    this.#bar = null;
    this.#escapes = [];
    this.#floating = null;
    this.#nativeFloating = null;
    this.#pageButtons = null;
    this.#set = null;
    this.#toast = null;
  }
  #followTabs(tabs, set) {
    try {
      return tabs.onActivated(() => void set.refresh().then(() => this.#redraw()));
    } catch {
      return () => void 0;
    }
  }
  #redraw() {
    const actions = this.#set?.current() ?? [];
    if (this.#bar?.shows(actions) === false) {
      this.#bar.replaceActions(actions);
    }
  }
}
export {
  AddressActions
};
