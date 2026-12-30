import { UrlCopier } from "../../shared/clipboard/UrlCopier.js";
import { GROUP_ATTRIBUTE } from "./AddressActionBar.js";
import { CopyLinkAction } from "./CopyLinkAction.js";
import { ExtensionButtons } from "./ExtensionButtons.js";
import { TranslatedTabs } from "./panel/TranslatePageAction.js";
import { ADDRESS_EDIT_INFO_ATTRIBUTE } from "./popups/AddressEditInfoButton.js";
import { AddressEditPopupWindow } from "./popups/AddressEditPopupWindow.js";
import { AddressEditTrigger } from "./popups/AddressEditTrigger.js";
import { POPUP_ATTRIBUTE } from "./popups/PopupWindow.js";
import { PopupWindows } from "./popups/PopupWindows.js";
import { SiteSettingsPopupWindow } from "./popups/SiteSettingsPopupWindow.js";
import { NativePageButtons } from "./NativePageButtons.js";
import { NavigationRow } from "./NavigationRow.js";
import { SiteControlsAction } from "./SiteControlsAction.js";
import { SiteControlsWindowBuilder } from "./SiteControlsWindowBuilder.js";
import { TranslateAction } from "./TranslateAction.js";
const SITE_INFO_MISSING = "the site info button was not found: the site controls button is off";
class AddressActionSet {
  #context;
  #copy;
  #extensions;
  #translated;
  #popup;
  #siteControls = null;
  #siteWindow = null;
  #controlsWindow = null;
  #addressWindow = null;
  #trigger = null;
  #activeTab;
  /**
   * The actions that the options turn on and that can work now: site controls only while Vivaldi
   * draws its native button, and one button per pinned extension.
   *
   * @param parts What the actions are built from.
   */
  constructor({ context, toast, root, window, changed }) {
    const { document, tabs, logger, pageTools } = context;
    this.#context = context;
    const clipboard = document.defaultView?.navigator.clipboard;
    this.#copy = new CopyLinkAction(UrlCopier.for(tabs, document, clipboard), toast, logger);
    this.#popup = { document, root, windows: new PopupWindows(), logger, side: this.#side };
    this.#extensions = new ExtensionButtons({ context, popup: this.#popup, window, changed });
    this.#translated = new TranslatedTabs(pageTools, tabs, logger, changed);
    this.#buildPopups(window);
    this.#warnMissingSite();
  }
  /**
   * Starts the activation trigger of the address edit panel, and follows the pins and the translations.
   */
  start() {
    this.#trigger?.start();
    this.#extensions.start();
    if (this.#controlsWindow !== null || this.#context.options.translate) {
      this.#translated.start();
    }
  }
  /**
   * Closes the popup windows and stops following, at the stop of the module.
   */
  stop() {
    this.#trigger?.stop();
    this.#addressWindow?.stop();
    this.#siteWindow?.stop();
    this.#controlsWindow?.stop();
    this.#extensions.stop();
    this.#translated.stop();
  }
  /**
   * Reads the extensions of the field again.
   *
   * @returns Resolves when the buttons are up to date; never rejects.
   */
  refresh() {
    return this.#extensions.refresh();
  }
  /**
   * @param tab The active tab, read again when an action runs or is drawn.
   */
  setActiveTab(tab) {
    this.#activeTab = tab;
  }
  /**
   * @returns The actions to draw now, in order.
   */
  current() {
    const copy = this.#context.options.copyLink ? this.#copy : null;
    const site = this.#find() === null ? null : this.#siteControls;
    return [this.#translate(), ...this.#extensions.actions(), copy, site].filter((action) => action !== null);
  }
  #translate() {
    const { document, options, pageTools, logger } = this.#context;
    if (!options.translate || !pageTools.canTranslate() || NativePageButtons.find(document) === null) {
      return null;
    }
    return new TranslateAction({
      activeTab: () => this.#activeTab,
      pageTools,
      translated: this.#translated,
      translateButton: () => NativePageButtons.find(document),
      closeAddress: () => {
        this.#addressWindow?.close();
      },
      logger
    });
  }
  #find = () => this.#context.document.querySelector(this.#context.selectors.get("siteInfoButton"));
  #side = () => this.#context.document.querySelector(this.#context.selectors.get("sidebarEnd")) === null ? "start" : "end";
  #buildPopups(window) {
    const { options } = this.#context;
    if (options.siteControls) {
      this.#buildSiteControls(window);
    }
    this.#addressWindow = options.addressEdit ? this.#buildAddressWindow() : null;
    this.#trigger = this.#addressWindow === null ? null : this.#buildTrigger(this.#addressWindow);
  }
  #buildSiteControls(window) {
    this.#siteWindow = this.#buildSiteWindow();
    this.#controlsWindow = SiteControlsWindowBuilder.build({
      context: this.#context,
      popup: this.#popup,
      window,
      extensions: this.#extensions,
      copyLink: this.#copy,
      translated: this.#translated
    });
    this.#siteControls = new SiteControlsAction(this.#find, this.#controlsWindow);
  }
  #warnMissingSite() {
    if (this.#siteControls !== null && this.#find() === null) {
      this.#context.logger.warn(SITE_INFO_MISSING);
    }
  }
  /**
   * Gives the popup window that owns a native popup, if any.
   *
   * @param popup The native popup node.
   * @returns The site settings window when it holds this popup open, otherwise null.
   */
  windowOwning(popup) {
    const window = this.#siteWindow;
    if (window === null || !window.isOpen()) return null;
    return popup.getAttribute(POPUP_ATTRIBUTE) === "site" ? window : null;
  }
  #buildSiteWindow() {
    const { selectors } = this.#context;
    const { root } = this.#popup;
    return new SiteSettingsPopupWindow(this.#popup, {
      button: this.#find,
      popups: () => Array.from(root.querySelectorAll(selectors.get("siteInfoPopup")))
    });
  }
  #buildAddressWindow() {
    const { document, selectors } = this.#context;
    return new AddressEditPopupWindow(this.#popup, {
      field: () => this.#field(),
      input: () => document.querySelector(selectors.get("tabAddressInput")),
      toolbar: (field) => field.closest(selectors.get("addressToolbar")),
      page: () => this.#visiblePage(),
      site: this.#siteWindow,
      dropdown: selectors.get("omniDropdown"),
      navigation: () => NavigationRow.find(document, selectors.get("nestedButtons"))
    });
  }
  #buildTrigger(window) {
    const { document, selectors } = this.#context;
    return new AddressEditTrigger({
      document,
      field: () => this.#field(),
      isOpen: () => window.isOpen(),
      open: (anchor) => window.open(anchor),
      ignore: () => `${selectors.get("addressNativeControls")}, [${GROUP_ATTRIBUTE}], [${ADDRESS_EDIT_INFO_ATTRIBUTE}]`
    });
  }
  #field() {
    const { document, selectors } = this.#context;
    return document.querySelector(selectors.get("tabAddressField"));
  }
  #visiblePage() {
    const { document, selectors } = this.#context;
    return Array.from(document.querySelectorAll(selectors.get("tabWebview"))).find((view) => view.getBoundingClientRect().width > 0) ?? null;
  }
}
export {
  AddressActionSet,
  SITE_INFO_MISSING
};
