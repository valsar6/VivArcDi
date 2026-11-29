import { nativeClick } from "./NativeClick.js";
const SMALL = 16;
const LARGE = 32;
const extensionButtonMissing = (id) => `the toolbar button of extension ${id} was not found: the extension shortcut is off`;
const extensionPopupGone = (id) => `extension ${id} has a popup and its toolbar button is gone: nothing was run`;
class ExtensionShortcutAction {
  id = "extensionShortcut";
  label;
  icon;
  needsAddress = false;
  attributes;
  #extension;
  #extensions;
  #find;
  #windowId;
  #logger;
  /**
   * A face on the toolbar button of an extension: a click presses that button as a pointer does.
   *
   * @param parts In order: the extension to show; what runs its action when the toolbar button is
   * gone; how to find the native toolbar button by id; the id of this window; the logger that
   * receives the warning of an action that could not run.
   */
  constructor(...[extension, extensions, find, windowId, logger]) {
    this.#extension = extension;
    this.#extensions = extensions;
    this.#find = find;
    this.#windowId = windowId;
    this.#logger = logger;
    this.label = extension.badgeTooltip === "" ? extension.name : extension.badgeTooltip;
    this.attributes = { "data-extension-id": extension.id };
    const small = extensions.iconUrl(extension.id, SMALL);
    const large = extensions.iconUrl(extension.id, LARGE);
    this.icon = `<img src="${small}" srcset="${small} 1x, ${large} 2x" alt="" draggable="false">`;
  }
  /**
   * Presses the native toolbar button; when Vivaldi has drawn it again and it is gone, runs the
   * action of the extension, unless the action has a popup.
   *
   * @returns Resolves when the action ran; never rejects.
   */
  async run() {
    const { id } = this.#extension;
    const native = this.#find(id);
    if (native !== null) {
      nativeClick(native);
      return;
    }
    try {
      const { popupUrl } = await this.#extensions.execute(id, await this.#windowId());
      if (popupUrl !== void 0) {
        this.#logger.warn(extensionPopupGone(id));
      }
    } catch (error) {
      this.#logger.error(`Could not run the action of extension ${id}`, error);
    }
  }
}
export {
  ExtensionShortcutAction,
  extensionButtonMissing,
  extensionPopupGone
};
