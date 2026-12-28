import { ExtensionIcon } from "./ExtensionIcon.js";
const ICON_SIZE = 16;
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
  #window;
  /**
   * A face on the toolbar button of an extension: a click opens its popup window under the clicked button.
   *
   * @param parts In order: the extension to show; what runs its action when the toolbar button is
   * gone; how to find the native toolbar button by id; the id of this window; the logger that
   * receives the warning of an action that could not run; the popup window that shows the popup
   * of the extension.
   */
  constructor(...[extension, extensions, find, windowId, logger, window]) {
    this.#extension = extension;
    this.#extensions = extensions;
    this.#find = find;
    this.#windowId = windowId;
    this.#logger = logger;
    this.#window = window;
    this.label = extension.badgeTooltip || extension.name;
    this.attributes = { "data-extension-id": extension.id };
    this.icon = ExtensionShortcutAction.#iconOf(extension);
  }
  static #iconOf(extension) {
    if (!ExtensionIcon.exists(extension)) {
      return ExtensionIcon.island(ICON_SIZE);
    }
    const src = ExtensionIcon.url(extension, ICON_SIZE);
    return `<img src="${src}" srcset="${ExtensionIcon.srcset(extension, ICON_SIZE)}" alt="" draggable="false">`;
  }
  /**
   * Opens or closes the popup window while the native toolbar button is there; when Vivaldi has
   * drawn it again and it is gone, runs the action of the extension, unless the action has a popup.
   *
   * @param anchor The button that was clicked.
   * @returns Resolves when the action ran; never rejects.
   */
  async run(anchor) {
    const { id } = this.#extension;
    const native = this.#find(id);
    if (native !== null) {
      this.#window.toggle(anchor);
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
  extensionPopupGone
};
