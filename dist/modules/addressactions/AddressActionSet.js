import { UrlCopier } from "../../shared/clipboard/UrlCopier.js";
import { GROUP_ATTRIBUTE } from "./AddressActionBar.js";
import { CopyLinkAction } from "./CopyLinkAction.js";
import { ExtensionChoice } from "./ExtensionChoice.js";
import { ExtensionShortcutAction, extensionButtonMissing } from "./ExtensionShortcutAction.js";
import { SiteControlsAction } from "./SiteControlsAction.js";
import { ADDRESS_EDIT_INFO_ATTRIBUTE } from "./popups/AddressEditInfoButton.js";
import { AddressEditPopupWindow } from "./popups/AddressEditPopupWindow.js";
import { AddressEditTrigger } from "./popups/AddressEditTrigger.js";
import { ExtensionSettingsPopupWindow } from "./popups/ExtensionSettingsPopupWindow.js";
import { SiteSettingsPopupWindow } from "./popups/SiteSettingsPopupWindow.js";
const SITE_INFO_MISSING = "the site info button was not found: the site controls button is off";
const EXTENSION_API_MISSING = "the extension API is missing: the extension shortcut is off";
class AddressActionSet {
  #copyLink;
  #siteControls = null;
  #find;
  #context;
  #extension = null;
  #private = null;
  #warned = "";
  #siteWindow = null;
  #extensionWindow = null;
  #addressWindow = null;
  #trigger = null;
  #extensionId = "";
  /**
   * The actions that the options turn on and that can work now: site controls only while Vivaldi
   * draws its native button.
   *
   * @param context What the module may use.
   * @param toast Confirms a copy.
   * @param windows Lets one popup window be open at a time.
   * @param root Where Vivaldi shows its popups.
   */
  constructor(context, toast, windows, root) {
    const { document, selectors, tabs, logger, options } = context;
    this.#context = context;
    this.#find = () => document.querySelector(selectors.get("siteInfoButton"));
    const clipboard = document.defaultView?.navigator.clipboard;
    this.#copyLink = options.copyLink ? new CopyLinkAction(UrlCopier.for(tabs, document, clipboard), toast, logger) : null;
    this.#buildPopups(windows, root);
    this.#warnMissingSite();
  }
  /**
   * Starts the activation trigger of the address edit panel; the popup windows need no start.
   */
  start() {
    this.#trigger?.start();
  }
  /**
   * Closes the popup windows, at the stop of the module.
   */
  stop() {
    this.#trigger?.stop();
    this.#addressWindow?.stop();
    this.#siteWindow?.stop();
    this.#extensionWindow?.stop();
  }
  /**
   * Asks again which extension the shortcut shows: the list and the toolbar can change. Draws
   * nothing in a private window, without the extension API, without a usable extension or without
   * its native toolbar button, and warns once for each reason that is worth a warning.
   *
   * @returns Resolves when the shortcut is up to date; never rejects.
   */
  async refresh() {
    this.#extension = await this.#buildExtension();
  }
  /**
   * @returns The actions to draw now, in order.
   */
  current() {
    const site = this.#find() === null ? null : this.#siteControls;
    return [this.#extension, this.#copyLink, site].filter((action) => action !== null);
  }
  #buildPopups(windows, root) {
    const { options } = this.#context;
    this.#siteWindow = options.siteControls ? this.#buildSiteWindow(windows, root) : null;
    this.#siteControls = this.#siteWindow === null ? null : new SiteControlsAction(this.#find, this.#siteWindow);
    this.#extensionWindow = options.extensionShortcut ? this.#buildExtensionWindow(windows, root) : null;
    this.#addressWindow = options.addressEdit ? this.#buildAddressWindow(windows, root) : null;
    this.#trigger = this.#addressWindow === null ? null : this.#buildTrigger(this.#addressWindow);
  }
  #warnMissingSite() {
    if (this.#siteControls !== null && this.#find() === null) {
      this.#context.logger.warn(SITE_INFO_MISSING);
    }
  }
  #buildSiteWindow(windows, root) {
    const { document, selectors, logger } = this.#context;
    return new SiteSettingsPopupWindow(
      { document, root, windows, logger, side: this.#side },
      { button: this.#find, popups: () => Array.from(root.querySelectorAll(selectors.get("siteInfoPopup"))) }
    );
  }
  #buildAddressWindow(windows, root) {
    const { document, selectors, logger } = this.#context;
    return new AddressEditPopupWindow(
      { document, root, windows, logger, side: this.#side },
      {
        field: () => this.#field(),
        input: () => document.querySelector(selectors.get("tabAddressInput")),
        toolbar: (field) => field.closest(selectors.get("addressToolbar")),
        page: () => this.#visiblePage(),
        site: this.#siteWindow,
        dropdown: selectors.get("omniDropdown")
      }
    );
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
  #buildExtensionWindow(windows, root) {
    const { document, selectors, logger, notices } = this.#context;
    return new ExtensionSettingsPopupWindow(
      { document, root, windows, logger, notices, side: this.#side },
      {
        button: () => this.#nativeButton(this.#extensionId),
        popup: () => root.querySelector(selectors.get("extensionPopup")),
        tabStrip: () => document.querySelector(selectors.get("tabStrip"))
      }
    );
  }
  #side = () => this.#context.document.querySelector(this.#context.selectors.get("sidebarEnd")) === null ? "start" : "end";
  async #buildExtension() {
    const { options, extensions, logger } = this.#context;
    if (!options.extensionShortcut) {
      return null;
    }
    try {
      if (await this.#inPrivateWindow()) {
        return null;
      }
      if (!extensions.available()) {
        this.#warnOnce(EXTENSION_API_MISSING);
        return null;
      }
      const chosen = ExtensionChoice.pick(await extensions.toolbarExtensions(), options.extensionId);
      if (chosen === null) {
        return null;
      }
      if (this.#nativeButton(chosen.id) === null) {
        this.#warnOnce(extensionButtonMissing(chosen.id));
        return null;
      }
      this.#warned = "";
      this.#extensionId = chosen.id;
      return this.#extensionAction(chosen);
    } catch (error) {
      logger.error("Could not read the extensions of the toolbar", error);
      return null;
    }
  }
  #extensionAction(chosen) {
    const { extensions, logger } = this.#context;
    if (this.#extensionWindow === null) {
      return null;
    }
    return new ExtensionShortcutAction(
      chosen,
      extensions,
      (id) => this.#nativeButton(id),
      () => this.#windowId(),
      logger,
      this.#extensionWindow
    );
  }
  async #inPrivateWindow() {
    const { windows } = this.#context;
    if (this.#private === null) {
      this.#private = !windows.available || (await windows.current()).incognito !== false;
    }
    return this.#private;
  }
  async #windowId() {
    const { id } = await this.#context.windows.current();
    if (id === void 0) {
      throw new Error("The current window has no id");
    }
    return id;
  }
  #nativeButton(id) {
    const { document, selectors } = this.#context;
    const buttons = Array.from(document.querySelectorAll(selectors.get("extensionButtons")));
    return buttons.find((button) => button.dataset["name"] === id) ?? null;
  }
  #warnOnce(message) {
    if (this.#warned !== message) {
      this.#warned = message;
      this.#context.logger.warn(message);
    }
  }
}
export {
  AddressActionSet,
  EXTENSION_API_MISSING,
  SITE_INFO_MISSING
};
