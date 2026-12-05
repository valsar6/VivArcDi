import { Module } from "../../core/boot/Module.js";
import { BridgeListener } from "./BridgeListener.js";
import { SettingsButton } from "./SettingsButton.js";
import { SettingsKeys } from "./SettingsKeys.js";
import { SettingsOpener } from "./SettingsOpener.js";
import { DEFAULT_SHORTCUT, SETTINGS_PAGE_OPTIONS } from "./SettingsPageOptions.js";
import { ShortcutPattern } from "./ShortcutPattern.js";
import { WavesBridge } from "./WavesBridge.js";
import { WindowPrefsBridge } from "./WindowPrefsBridge.js";
class SettingsPage extends Module {
  static id = "settings-page";
  static privateWindows = "allowed";
  static options = SETTINGS_PAGE_OPTIONS;
  #keys = null;
  #button = null;
  #listener = null;
  #waves = null;
  /**
   * Opens the VivArcDi Settings page in a tab on the `shortcut` option, pressed in the interface or in
   * a web page. A shortcut that is not a combination falls back to the default, with a warning. The
   * module stores nothing.
   *
   * @param context What the module may use.
   */
  start(context) {
    const { document, selectors, tabs, notices, logger, options } = context;
    const opener = new SettingsOpener({ tabs, notices, logger, origin: document.location.origin });
    this.#keys = new SettingsKeys(context, { ...this.#shortcut(options.shortcut, context), open: () => void opener.open() });
    void this.#keys.start();
    if (options.button) {
      this.#button = new SettingsButton({ document, selectors, opener, logger });
      this.#button.start();
    }
    this.#startBridge(context);
  }
  /**
   * Stops listening for the shortcut and removes the panel bar button.
   */
  stop() {
    this.#keys?.stop();
    this.#keys = null;
    this.#button?.stop();
    this.#button = null;
    this.#waves?.stop();
    this.#waves = null;
    this.#listener?.detach();
    this.#listener = null;
  }
  #startBridge({ runtime, prefs, logger }) {
    if (!runtime.messagesAvailable || !runtime.connectionsAvailable) {
      logger.warn("the settings page bridge is off: chrome.runtime messages and ports are not available");
      return;
    }
    const listener = new BridgeListener();
    this.#waves = new WavesBridge(listener);
    this.#waves.start();
    new WindowPrefsBridge(listener, prefs, runtime, logger).start();
    listener.attach(this.#windowRuntime(runtime));
    this.#listener = listener;
  }
  #windowRuntime(runtime) {
    const removers = /* @__PURE__ */ new Map();
    const event = (add) => ({
      addListener: (listener) => void removers.set(listener, add(listener)),
      removeListener: (listener) => {
        removers.get(listener)?.();
        removers.delete(listener);
      }
    });
    return {
      onMessage: event((listener) => runtime.onRequest(listener)),
      onConnect: event((listener) => runtime.onConnect(listener))
    };
  }
  #shortcut(text, { logger }) {
    const parsed = ShortcutPattern.parse(text);
    if (parsed !== null) {
      return { pattern: parsed, shortcut: text };
    }
    logger.warn(`option "shortcut" is "${text}", not a combination such as ${DEFAULT_SHORTCUT}: using ${DEFAULT_SHORTCUT}`);
    return { pattern: ShortcutPattern.parse(DEFAULT_SHORTCUT), shortcut: DEFAULT_SHORTCUT };
  }
}
export {
  SettingsPage
};
