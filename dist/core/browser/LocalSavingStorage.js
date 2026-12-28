class LocalSavingStorage {
  mode = "persistent";
  #storage;
  #logger;
  #events;
  #warned = false;
  #watchers = /* @__PURE__ */ new Map();
  #listening = false;
  #onStorage = (event) => this.#follow(event);
  /**
   * Adapts a working `localStorage` to `SavingStorage`.
   *
   * @param storage A `Storage` that accepted a probe write.
   * @param logger Logger for write failures.
   * @param events The window that tells when another document changes the storage, if any.
   */
  constructor(storage, logger, events = null) {
    this.#storage = storage;
    this.#logger = logger;
    this.#events = events;
  }
  /**
   * @param key A key.
   * @returns The saved text, or null.
   */
  getItem(key) {
    return this.#storage.getItem(key);
  }
  /**
   * Saves a text, ignoring the outcome.
   *
   * @param key A key.
   * @param value The text.
   */
  setItem(key, value) {
    void this.save(key, value);
  }
  /**
   * @param key A key.
   * @param value The text.
   * @returns `saved`, or `failed` when the write throws (for example a full quota).
   */
  save(key, value) {
    try {
      this.#storage.setItem(key, value);
      return Promise.resolve("saved");
    } catch (error) {
      if (!this.#warned) {
        this.#warned = true;
        this.#logger.warn("could not save to localStorage: values last until Vivaldi restarts", error);
      }
      return Promise.resolve("failed");
    }
  }
  /**
   * Does nothing: every read already goes to `localStorage`.
   *
   * @returns A settled promise.
   */
  reload() {
    return Promise.resolve();
  }
  /**
   * Calls a listener when another document sharing this `localStorage` changes the text of a key.
   * The `storage` event does not fire in the document that wrote the value.
   *
   * @param key A key.
   * @param listener Receives the new text, or null when the key is gone.
   * @returns The function that stops watching.
   */
  watch(key, listener) {
    const watchers = this.#watchers.get(key) ?? /* @__PURE__ */ new Set();
    watchers.add(listener);
    this.#watchers.set(key, watchers);
    this.#listen();
    return () => {
      watchers.delete(listener);
      if (watchers.size === 0) {
        this.#watchers.delete(key);
        if (this.#watchers.size === 0 && this.#listening) {
          this.#events?.removeEventListener("storage", this.#onStorage);
          this.#listening = false;
        }
      }
    };
  }
  #listen() {
    if (!this.#listening && this.#events !== null) {
      this.#events.addEventListener("storage", this.#onStorage);
      this.#listening = true;
    }
  }
  #follow(event) {
    if (event.key === null) {
      [...this.#watchers.keys()].forEach((key) => this.#notify(key, null));
      return;
    }
    this.#notify(event.key, event.newValue);
  }
  #notify(key, text) {
    this.#watchers.get(key)?.forEach((listener) => listener(text));
  }
}
export {
  LocalSavingStorage
};
