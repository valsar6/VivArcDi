import { PRIVATE } from "../../modules/settingspage/bridge/WindowPrefsProtocol.js";
import { BridgeCallError } from "../BridgeCaller.js";
const SAVE_FAILED_TEXT = "The preference could not be saved.";
class WriteWindowPrefCommand {
  id = "write-window-pref";
  #prefs;
  #key;
  #value;
  /**
   * @param prefs The window preferences, over the bridge.
   * @param key The preference to write.
   * @param value The new value.
   */
  constructor(prefs, key, value) {
    this.#prefs = prefs;
    this.#key = key;
    this.#value = value;
  }
  unavailableReason() {
    return null;
  }
  async execute() {
    try {
      await this.#prefs.set(this.#key, this.#value);
      return { kind: "done" };
    } catch (error) {
      const message = error instanceof Error && error.message !== "" ? error.message : SAVE_FAILED_TEXT;
      return error instanceof BridgeCallError && error.kind === PRIVATE ? { kind: "private", message } : { kind: "failed", message };
    }
  }
  async undo() {
    await Promise.resolve();
  }
}
export {
  SAVE_FAILED_TEXT,
  WriteWindowPrefCommand
};
