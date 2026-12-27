import { UNAVAILABLE } from "../modules/settingspage/bridge/BridgeProtocol.js";
import { WAVES_CHANGED, WAVES_CHANNEL } from "../modules/settingspage/bridge/WavesProtocol.js";
import { BridgeCallError } from "./BridgeCaller.js";
class WavesClient {
  #caller;
  /** @param caller The page's bridge. */
  constructor(caller) {
    this.#caller = caller;
  }
  /** @returns The waves, in display order. */
  async waves() {
    return await this.#caller.call(WAVES_CHANNEL, "list");
  }
  /** @returns The id of the current wave, or null. */
  async current() {
    return await this.#caller.call(WAVES_CHANNEL, "current");
  }
  /**
   * @param id The wave the user wants.
   * @returns Whether choosing it needs the user's confirmation.
   */
  async needsConfirmation(id) {
    return await this.#caller.call(WAVES_CHANNEL, "needsConfirmation", { id });
  }
  /**
   * @param id The wave to choose.
   * @param choice Whether the user confirmed.
   * @throws {BridgeCallError} With a readable message when the window refuses.
   */
  async choose(id, choice) {
    await this.#caller.call(WAVES_CHANNEL, "choose", { id, confirmed: choice.confirmed });
  }
  /**
   * @param listener Called with the current wave each time it changes.
   * @returns A function that removes the listener.
   */
  onChange(listener) {
    return this.#caller.listen(WAVES_CHANGED, (message) => listener(typeof message["current"] === "string" ? message["current"] : null));
  }
  /** @returns Whether the window publishes the waves service; false when it answers `unavailable`. */
  async available() {
    try {
      await this.waves();
      return true;
    } catch (error) {
      if (error instanceof BridgeCallError && error.kind === UNAVAILABLE) {
        return false;
      }
      throw error;
    }
  }
}
export {
  WavesClient
};
