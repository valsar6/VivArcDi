class BrowserExtensions {
  #chrome;
  #utils;
  /**
   * The installed extensions, those of Vivaldi's toolbar and their actions. It is the only place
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
      this.#require().utils.getToolbarExtensions((list) => this.#settle(list, resolve, reject));
    });
  }
  /**
   * @param id The extension id.
   * @param size The icon size in pixels.
   * @returns The URL of the icon of the extension, the closest declared size that is not smaller than `size`.
   */
  iconUrl(id, size) {
    return `chrome://extension-icon/${id}/${size}/2`;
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
      this.#require().utils.executeExtensionAction(id, windowId, (result) => this.#settle(result ?? {}, resolve, reject));
    });
  }
  /**
   * @returns Every installed item, themes and apps included, as `chrome.management.getAll` gives it.
   * @throws {Error} When the api is not available or reports an error.
   */
  installed() {
    return new Promise((resolve, reject) => {
      this.#require().management.getAll((list) => this.#settle(list, resolve, reject));
    });
  }
  /**
   * @param id The extension id.
   * @param enabled Whether the extension is to be on.
   * @returns Resolves when the extension is in that state.
   * @throws {Error} When the api is not available or reports an error.
   */
  setEnabled(id, enabled) {
    return new Promise((resolve, reject) => {
      this.#require().management.setEnabled(id, enabled, () => this.#settle(void 0, resolve, reject));
    });
  }
  /**
   * Opens the options of an extension as Vivaldi does, in a new active tab. The call takes no
   * callback, so only a failure it reports at once is seen.
   *
   * @param id The extension id.
   * @param windowId The window that receives the tab.
   * @returns Resolves when Vivaldi has taken the call.
   * @throws {Error} When the api is not available or reports an error.
   */
  showExtensionOptions(id, windowId) {
    return new Promise((resolve, reject) => {
      this.#require().utils.showExtensionOptions(id, windowId);
      this.#settle(void 0, resolve, reject);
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
    const management = this.#chrome?.management;
    if (management === void 0 || this.#utils === void 0) {
      throw new Error("the extension api is not available");
    }
    return { management, utils: this.#utils };
  }
}
export {
  BrowserExtensions
};
