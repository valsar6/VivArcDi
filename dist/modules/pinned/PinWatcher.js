import { SavedAddresses } from "./SavedAddresses.js";
class PinWatcher {
  #tabs;
  #addresses;
  #logger;
  #unsubscribe = null;
  #windowId = null;
  /**
   * Gives pinned tabs their own page: the page they show when they are pinned, when the
   * module first sees them pinned, or, for a pinned tab that has none yet, the first web page that
   * finishes loading. Unpinning forgets it.
   *
   * @param tabs Tabs API.
   * @param addresses Where own pages are kept.
   * @param logger Reports failures.
   */
  constructor(tabs, addresses, logger) {
    this.#tabs = tabs;
    this.#addresses = addresses;
    this.#logger = logger;
  }
  /**
   * Saves the own page of the pinned tabs of this window that have none and starts following pins.
   */
  async start() {
    this.#windowId = await this.#tabs.ownWindowId();
    this.#unsubscribe = this.#tabs.onUpdated((tabId, change, tab) => void this.#follow(tabId, change, tab));
    const pinned = await this.#tabs.query({ pinned: true, currentWindow: true });
    await Promise.all(pinned.filter((tab) => SavedAddresses.needsAddress(tab)).map((tab) => this.#save(tab)));
  }
  /**
   * Stops following pins.
   */
  stop() {
    this.#unsubscribe?.();
    this.#unsubscribe = null;
  }
  async #follow(tabId, change, tab) {
    if (this.#windowId !== null && tab.windowId !== this.#windowId) {
      return;
    }
    try {
      if (change.pinned === false) {
        await this.#addresses.forget(tabId);
      } else if (this.#readyToSave(change, tab)) {
        await this.#save(tab);
      }
    } catch (error) {
      this.#logger.error(`Could not update the own page of tab ${tabId}`, error);
    }
  }
  #readyToSave(change, tab) {
    return (change.pinned === true || change.status === "complete") && SavedAddresses.needsAddress(tab);
  }
  async #save(tab) {
    if (tab.id !== void 0 && tab.url !== void 0) {
      await this.#addresses.save(tab.id, tab.url);
    }
  }
}
export {
  PinWatcher
};
