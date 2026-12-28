import { ExtensionList } from "./ExtensionList.js";
import { ExtensionShortcutAction } from "./ExtensionShortcutAction.js";
import { PANEL_LOGS } from "./panel/PanelTexts.js";
import { PinnedExtensions } from "./PinnedExtensions.js";
import { ExtensionSettingsPopupWindow } from "./popups/ExtensionSettingsPopupWindow.js";
const EXTENSION_API_MISSING = "the extension API is missing: the extension shortcut is off";
class ExtensionButtons {
  /** The pins of this window; null in a private window, which reads and writes none. */
  pinned;
  #parts;
  #popups = /* @__PURE__ */ new Map();
  #candidates = [];
  #stopPinned = null;
  #warned = false;
  /**
   * The extensions of the address field: one button per pinned, turned-on extension, drawn from the list read
   * last, and one popup window per extension.
   *
   * @param parts What the module may use, what every popup window needs and what this window is.
   */
  constructor(parts) {
    this.#parts = parts;
    this.pinned = parts.window.isPrivate ? null : new PinnedExtensions(parts.context.syncAreaStorage);
  }
  /**
   * Follows the pins: the buttons change at once, and the list is read again.
   */
  start() {
    this.#stopPinned = this.pinned?.onChange(() => {
      this.#parts.changed();
      void this.refresh();
    }) ?? null;
  }
  /**
   * Closes the popup windows and stops following the pins.
   */
  stop() {
    this.#stopPinned?.();
    this.#stopPinned = null;
    this.#popups.forEach((popup) => popup.stop());
  }
  /**
   * Reads the extensions again, when the field draws any. Without the extension API it warns once.
   *
   * @returns Resolves when the buttons are up to date; never rejects.
   */
  async refresh() {
    if (!this.#drawn()) {
      return;
    }
    const { extensions, logger } = this.#parts.context;
    if (!extensions.available()) {
      this.#warnApiMissing();
      return;
    }
    try {
      await this.read();
    } catch (error) {
      this.#candidates = [];
      this.#parts.changed();
      logger.error(PANEL_LOGS.extensionsUnread, error);
    }
  }
  /**
   * Reads the extensions once, for the field and for whoever asks.
   *
   * @returns Every installed item and the toolbar list.
   * @throws {Error} When the extension API is not available or reports an error.
   */
  async read() {
    const { extensions, runtime } = this.#parts.context;
    const [installed, toolbar] = await Promise.all([extensions.installed(), extensions.toolbarExtensions()]);
    this.#candidates = ExtensionList.of(installed, toolbar, runtime.extensionId).filter(({ enabled }) => enabled).map((extension) => this.#candidate(extension, toolbar));
    this.#parts.changed();
    return { installed, toolbar };
  }
  /**
   * @returns The buttons to draw now, in Vivaldi's order.
   */
  actions() {
    if (!this.#drawn()) {
      return [];
    }
    const pinned = new Set(this.pinned?.ids());
    return this.#candidates.filter(({ id }) => pinned.has(id)).map(({ action }) => action);
  }
  /**
   * Runs the action of an extension, its popup under the anchor.
   *
   * @param extension The extension to run.
   * @param anchor The button the popup hangs from.
   */
  run(extension, anchor) {
    void this.#action(extension).run(anchor);
  }
  #drawn() {
    return this.pinned !== null && this.#parts.context.options.extensionShortcut;
  }
  #candidate(extension, toolbar) {
    const { badgeTooltip = "", badgeIcon = "" } = toolbar.find((entry) => entry.id === extension.id) ?? {};
    return { id: extension.id, action: this.#action({ ...extension, badgeTooltip, badgeIcon }) };
  }
  #action(extension) {
    const { context, window } = this.#parts;
    return new ExtensionShortcutAction(
      extension,
      context.extensions,
      (id) => this.#nativeButton(id),
      () => window.requireId(),
      context.logger,
      this.#popupOf(extension.id)
    );
  }
  #popupOf(id) {
    const existing = this.#popups.get(id);
    if (existing !== void 0) {
      return existing;
    }
    const { context, popup } = this.#parts;
    const { document, selectors, notices } = context;
    const created = new ExtensionSettingsPopupWindow(
      { ...popup, notices },
      {
        button: () => this.#nativeButton(id),
        popup: () => popup.root.querySelector(selectors.get("extensionPopup")),
        tabStrip: () => document.querySelector(selectors.get("tabStrip"))
      }
    );
    this.#popups.set(id, created);
    return created;
  }
  #nativeButton(id) {
    const { document, selectors } = this.#parts.context;
    const buttons = Array.from(document.querySelectorAll(selectors.get("extensionButtons")));
    return buttons.find((button) => button.dataset["name"] === id) ?? null;
  }
  #warnApiMissing() {
    if (!this.#warned) {
      this.#warned = true;
      this.#parts.context.logger.warn(EXTENSION_API_MISSING);
    }
  }
}
export {
  EXTENSION_API_MISSING,
  ExtensionButtons
};
