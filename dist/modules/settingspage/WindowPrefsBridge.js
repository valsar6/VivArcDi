import { WORKSPACE_NAME_PREF } from "../../shared/spaces/WorkspaceNamePref.js";
import { UNAVAILABLE, UNKNOWN_CALL } from "./bridge/BridgeProtocol.js";
import { WEBSITE_APPEARANCE_PREF } from "./bridge/WebsiteAppearancePref.js";
import { PRIVATE, REFUSED, WINDOW_PREFS_CHANNEL } from "./bridge/WindowPrefsProtocol.js";
import { BridgeError } from "./BridgeListener.js";
const WINDOW_PREF_KEYS = [WORKSPACE_NAME_PREF, WEBSITE_APPEARANCE_PREF];
class WindowPrefsBridge {
  #listener;
  #prefs;
  #window;
  #logger;
  /**
   * @param listener The window's shared listener; the bridge registers the `window-prefs` channel on it.
   * @param prefs Vivaldi's preferences.
   * @param window Tells whether this window is private.
   * @param logger Receives one warning per refused request.
   */
  constructor(listener, prefs, window, logger) {
    this.#listener = listener;
    this.#prefs = prefs;
    this.#window = window;
    this.#logger = logger;
  }
  /** Registers the channel. */
  start() {
    this.#listener.register(WINDOW_PREFS_CHANNEL, (request) => this.#guarded(request));
  }
  async #guarded(request) {
    try {
      await this.#check(request);
      return request.call === "get" ? await this.#prefs.get(String(request["key"])) : this.#write(request);
    } catch (error) {
      this.#logger.warn("a window preference request was refused", error);
      throw error;
    }
  }
  async #check(request) {
    const key = String(request["key"]);
    if (request.call !== "get" && request.call !== "set") {
      throw new BridgeError(UNKNOWN_CALL, `unknown call "${request.call}"`);
    }
    if (!WINDOW_PREF_KEYS.includes(key)) {
      throw new BridgeError(REFUSED, `the preference "${key}" is not on the allow-list`);
    }
    if (request.call === "set" && await this.#window.isPrivateWindow()) {
      throw new BridgeError(PRIVATE, "preferences are not written in a private window");
    }
    this.#requireAvailable(request.call === "set");
  }
  #requireAvailable(writing) {
    if (!this.#prefs.available || writing && !this.#prefs.canSet) {
      throw new BridgeError(UNAVAILABLE, "Vivaldi preferences are not available");
    }
  }
  #write(request) {
    this.#prefs.set(String(request["key"]), request["value"]);
    return void 0;
  }
}
export {
  WINDOW_PREFS_CHANNEL,
  WINDOW_PREF_KEYS,
  WindowPrefsBridge
};
