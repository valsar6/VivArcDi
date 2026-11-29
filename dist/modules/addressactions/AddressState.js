class AddressState {
  #tabs;
  #onChange;
  #unsubscribe = [];
  #last = null;
  /**
   * Follows whether the active tab has an address, with the rule of `UrlCopier`.
   *
   * @param tabs Reads the active tab and reports tab changes.
   * @param onChange Called when the answer changes.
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
    const has = Boolean(tab?.url || tab?.pendingUrl);
    if (has !== this.#last) {
      this.#last = has;
      this.#onChange(has);
    }
  }
}
export {
  AddressState
};
