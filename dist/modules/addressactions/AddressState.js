const addressOf = (tab) => tab?.url || tab?.pendingUrl;
const sameState = (last, next) => last !== null && last.id === next.id && last.address === next.address;
class AddressState {
  #tabs;
  #onChange;
  #unsubscribe = [];
  #last = null;
  /**
   * Follows the active tab's id and address, with the address rule of `UrlCopier`.
   *
   * @param tabs Reads the active tab and reports tab changes.
   * @param onChange Called when the active tab or its address changes.
   */
  constructor(tabs, onChange) {
    this.#tabs = tabs;
    this.#onChange = onChange;
  }
  /**
   * Reads the active tab and refreshes on `tabs.onActivated` and on `tabs.onUpdated`. Without
   * `onActivated` it refreshes on `onUpdated` only.
   */
  async start() {
    const refresh = () => void this.#refresh();
    this.#unsubscribe.push(this.#tabs.onUpdated(refresh));
    try {
      this.#unsubscribe.push(this.#tabs.onActivated(refresh));
    } catch {
      this.#unsubscribe.push(() => void 0);
    }
    await this.#refresh();
  }
  /**
   * Removes the listeners.
   */
  stop() {
    this.#unsubscribe.forEach((unsubscribe) => unsubscribe());
    this.#unsubscribe = [];
    this.#last = null;
  }
  async #refresh() {
    const [tab] = await this.#tabs.query({ active: true, currentWindow: true });
    const next = { id: tab?.id, address: addressOf(tab) };
    if (sameState(this.#last, next)) return;
    this.#last = next;
    this.#onChange(tab);
  }
}
export {
  AddressState
};
