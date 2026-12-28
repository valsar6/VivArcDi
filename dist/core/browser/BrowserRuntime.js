class BrowserRuntime {
  #chrome;
  #onMessage;
  #onConnect;
  #windows;
  /**
   * Access to `chrome.runtime` messages and `chrome.windows` from Vivaldi's interface.
   *
   * @param chromeApi The global `chrome` object, or undefined where it does not exist.
   */
  constructor(chromeApi) {
    this.#chrome = chromeApi;
    const runtime = chromeApi?.runtime;
    this.#onMessage = runtime?.onMessage ?? null;
    this.#onConnect = runtime?.onConnect ?? null;
    this.#windows = chromeApi?.windows ?? null;
  }
  /**
   * @returns Whether messages from injected scripts can be received.
   */
  get messagesAvailable() {
    return this.#onMessage !== null;
  }
  /**
   * @returns Whether ports opened by other documents of the extension can be received.
   */
  get connectionsAvailable() {
    return this.#onConnect !== null;
  }
  /**
   * The error of the last `chrome` call. Read it only inside the callback of that call.
   *
   * @returns The message of `chrome.runtime.lastError`, or null when there is no error.
   */
  get lastError() {
    const error = this.#chrome?.runtime?.lastError;
    return error ? error.message ?? "unknown error" : null;
  }
  /**
   * @returns The id of the extension that runs this document, or an empty string where it is unknown.
   */
  get extensionId() {
    return this.#chrome?.runtime?.id ?? "";
  }
  /**
   * Listens to messages sent with `chrome.runtime.sendMessage`.
   *
   * @param listener Called with each message.
   * @returns A function that removes the listener.
   * @throws {Error} When `chrome.runtime.onMessage` is missing.
   */
  onMessage(listener) {
    const event = this.#onMessage;
    if (event === null) {
      throw new Error("chrome.runtime.onMessage is not available");
    }
    event.addListener(listener);
    return () => event.removeListener(listener);
  }
  /**
   * Listens to messages that the listener answers through `reply`.
   *
   * @param listener Called with each message; it returns true when it will call `reply`.
   * @returns A function that removes the listener.
   * @throws {Error} When `chrome.runtime.onMessage` is missing.
   */
  onRequest(listener) {
    const event = this.#onMessage;
    if (event === null) {
      throw new Error("chrome.runtime.onMessage is not available");
    }
    event.addListener(listener);
    return () => event.removeListener(listener);
  }
  /**
   * Listens to ports opened with `chrome.runtime.connect`.
   *
   * @param listener Called with each new port.
   * @returns A function that removes the listener.
   * @throws {Error} When `chrome.runtime.onConnect` is missing.
   */
  onConnect(listener) {
    const event = this.#onConnect;
    if (event === null) {
      throw new Error("chrome.runtime.onConnect is not available");
    }
    event.addListener(listener);
    return () => event.removeListener(listener);
  }
  /**
   * Sends a message to the other documents of the extension, such as the interface of another window.
   *
   * @param message The message; it is not delivered to the sender.
   * @returns Resolves once the message was handed over; rejects when `chrome.runtime.sendMessage` is missing.
   */
  sendMessage(message) {
    const send = this.#chrome?.runtime?.sendMessage;
    if (send === void 0) {
      return Promise.reject(new Error("chrome.runtime.sendMessage is not available"));
    }
    return new Promise((resolve) => {
      send.call(this.#chrome?.runtime, message, () => {
        void this.#chrome?.runtime?.lastError;
        resolve();
      });
    });
  }
  /**
   * Opens a URL in a new browser window.
   *
   * @param url Address to open.
   * @returns Resolves once the window was requested.
   */
  openWindow(url) {
    const windows = this.#windows;
    if (windows === null) {
      return Promise.reject(new Error("chrome.windows is not available"));
    }
    return new Promise((resolve) => windows.create({ url }, () => resolve()));
  }
  /**
   * @returns Whether this window is a private window.
   * @throws {Error} When `chrome.windows.getCurrent` is missing or fails.
   */
  async isPrivateWindow() {
    return (await this.#currentWindow()).incognito === true;
  }
  /**
   * @returns The id of this window, as `chrome.tabs` knows it.
   * @throws {Error} When `chrome.windows.getCurrent` is missing or fails, or gives no id.
   */
  async currentWindowId() {
    const { id } = await this.#currentWindow();
    if (id === void 0) {
      throw new Error("The current window has no id");
    }
    return id;
  }
  /**
   * @returns The `vivExtData` text of this window, where Vivaldi keeps the directions of its splits.
   * @throws {Error} When `chrome.windows.getCurrent` is missing or fails.
   */
  async currentWindowData() {
    return (await this.#currentWindow()).vivExtData;
  }
  #currentWindow() {
    const getCurrent = this.#windows?.getCurrent;
    if (getCurrent === void 0) {
      return Promise.reject(new Error("chrome.windows.getCurrent is not available"));
    }
    return new Promise((resolve, reject) => {
      getCurrent.call(this.#windows, (info) => {
        const error = this.#chrome?.runtime?.lastError;
        if (error) {
          reject(new Error(error.message));
        } else {
          resolve(info ?? {});
        }
      });
    });
  }
}
export {
  BrowserRuntime
};
