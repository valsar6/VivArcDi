class BrowserExtensions {
  #chrome;
  #utils;
  /**
   * Read-only access to the extensions of Vivaldi's toolbar and to their actions. It is the only place
   * that touches `vivaldi.extensionActionUtils` and `chrome.management`.
   *
   * @param chromeApi The global `chrome` object, or undefined where it does not exist.
   * @param vivaldiApi The global `vivaldi` object, or undefined where it does not exist.
   */
  constructor(chromeApi, vivaldiApi) {
    this.#chrome = chromeApi;
    this.#utils = vivaldiApi?.extensionActionUtils;
  }
  /**
   * @param chromeApi The global `chrome` object, or undefined where it does not exist.
   * @returns The extensions of the running window, with the global `vivaldi` object.
   */
  static fromGlobals(chromeApi) {
    return new BrowserExtensions(chromeApi, globalThis.vivaldi);
  }
  /**
   * @returns Whether both `chrome.management` and `vivaldi.extensionActionUtils` exist.
   */
  available() {
    return this.#chrome?.management !== void 0 && this.#utils !== void 0;
  }
  /**
   * @returns The extensions Vivaldi shows in its toolbar, in its order.
   * @throws {Error} When the api is not available or reports an error.
   */
  toolbarExtensions() {
    return new Promise((resolve, reject) => {
      this.#require().getToolbarExtensions((list) => this.#settle(list, resolve, reject));
    });
  }
  /**
   * @param id The extension id.
   * @param size The icon size in pixels.
   * @returns The URL of the icon of the extension, as `chrome.management.getAll` gives it.
   */
  iconUrl(id, size) {
    return `chrome://extension-icon/${id}/${size}/0`;
  }
  /**
   * Runs the action of an extension in a window, as a click on its toolbar button does.
   *
   * @param id The extension id.
   * @param windowId The window in which the action runs.
   * @returns The popup of the action, if it has one: Vivaldi runs nothing then.
   * @throws {Error} When the api is not available or reports an error.
   */
  execute(id, windowId) {
    return new Promise((resolve, reject) => {
      this.#require().executeExtensionAction(id, windowId, (result) => this.#settle(result ?? {}, resolve, reject));
    });
  }
  #settle(value, resolve, reject) {
    const message = this.#chrome?.runtime?.lastError?.message;
    if (message === void 0) {
      resolve(value);
    } else {
      reject(new Error(message));
    }
  }
  #require() {
    if (this.#chrome?.management === void 0 || this.#utils === void 0) {
      throw new Error("the extension api is not available");
    }
    return this.#utils;
  }
}
export {
  BrowserExtensions
};
