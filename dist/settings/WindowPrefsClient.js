import { WINDOW_PREFS_CHANNEL } from "../modules/settingspage/bridge/WindowPrefsProtocol.js";
class WindowPrefsClient {
  #caller;
  /** @param caller The page's bridge. */
  constructor(caller) {
    this.#caller = caller;
  }
  /**
   * @param key The preference to read.
   * @returns Its value, undefined when the window has none.
   * @throws {BridgeCallError} When the window refuses the key or cannot read.
   */
  get(key) {
    return this.#caller.call(WINDOW_PREFS_CHANNEL, "get", { key });
  }
  /**
   * @param key The preference to write.
   * @param value The new value.
   * @throws {BridgeCallError} When the window refuses the key, is private or cannot write.
   */
  async set(key, value) {
    await this.#caller.call(WINDOW_PREFS_CHANNEL, "set", { key, value });
  }
}
export {
  WindowPrefsClient
};
