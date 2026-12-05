import { ForwardedKeys } from "../../core/browser/ForwardedKeys.js";
import { WindowKeys } from "../../core/dom/WindowKeys.js";
import { parseSettingsKeyMessage } from "./SettingsKeyMessage.js";
const KEYS_PATH = "page/settings-keys.js";
const KEYS_GLOBAL = "VivArcDiSettingsKeys";
const DUPLICATE_MS = 500;
const SCRIPT_MISSING_WARNING = "the settings page shortcut works only while the interface has the focus";
class SettingsKeys {
  #context;
  #setup;
  #token = crypto.randomUUID();
  #windowKeys;
  #forwarded = null;
  #last = null;
  /**
   * Catches the settings page shortcut in the interface and, when it has Mod or Alt, in every tab's
   * page through an injected script that forwards it with a token.
   *
   * @param context The context of the settings-page module.
   * @param setup The combination, what it opens and the clock.
   */
  constructor(context, setup) {
    this.#context = context;
    this.#setup = setup;
    this.#windowKeys = new WindowKeys(
      context.document,
      (event) => setup.pattern.matches(event) ? "open" : null,
      () => this.#request("interface")
    );
  }
  /**
   * Starts catching the shortcut. Without page scripts it still works while the interface has the
   * focus, and one warning is logged.
   *
   * @returns Resolves once the page script is being injected or was given up; never rejects.
   */
  async start() {
    this.#windowKeys.attach();
    if (!this.#setup.pattern.hasModOrAlt) {
      return;
    }
    this.#forwarded = new ForwardedKeys(this.#context, {
      path: KEYS_PATH,
      globalName: KEYS_GLOBAL,
      argument: { token: this.#token, shortcut: this.#setup.shortcut },
      purpose: "settings page shortcut",
      onMessage: (value) => this.#receive(value)
    });
    try {
      await this.#forwarded.start();
    } catch (error) {
      this.#context.logger.warn(SCRIPT_MISSING_WARNING, error);
    }
  }
  /**
   * Stops catching and removes the page script.
   */
  stop() {
    this.#windowKeys.detach();
    this.#forwarded?.stop();
    this.#forwarded = null;
  }
  #receive(value) {
    if (parseSettingsKeyMessage(value)?.token === this.#token) {
      this.#request("page");
    }
  }
  #request(source) {
    const at = (this.#setup.now ?? Date.now)();
    const last = this.#last;
    if (last !== null && last.source !== source && at - last.at < DUPLICATE_MS) {
      return;
    }
    this.#last = { source, at };
    this.#setup.open();
  }
}
export {
  DUPLICATE_MS,
  SCRIPT_MISSING_WARNING,
  SettingsKeys
};
