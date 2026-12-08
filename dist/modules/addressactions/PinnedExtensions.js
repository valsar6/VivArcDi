import { StoredFormat } from "../../core/browser/StoredFormat.js";
const KEY = "vivarcdi.pinnedExtensions";
const FORMAT = new StoredFormat({
  empty: [],
  read: (data) => {
    if (!Array.isArray(data)) {
      return null;
    }
    const ids = data.filter((id) => typeof id === "string");
    return { value: ids, skipped: ids.length < data.length };
  }
});
class PinnedExtensions {
  #storage;
  #listeners = /* @__PURE__ */ new Set();
  /**
   * The ids of the extensions the user pinned to the address field. An id whose extension is not
   * installed stays: only `unpin` removes one.
   *
   * @param storage Where the ids are kept.
   */
  constructor(storage) {
    this.#storage = storage;
  }
  /** @returns The pinned ids, in the order they were pinned. */
  ids() {
    return [...this.#read()];
  }
  /**
   * @param id An extension id.
   * @returns Whether it is pinned.
   */
  has(id) {
    return this.#read().has(id);
  }
  /**
   * @param id The extension to pin.
   */
  pin(id) {
    const ids = this.#read();
    if (!ids.has(id)) {
      this.#write(ids.add(id));
    }
  }
  /**
   * @param id The extension to unpin.
   */
  unpin(id) {
    const ids = this.#read();
    if (ids.delete(id)) {
      this.#write(ids);
    }
  }
  /**
   * @param listener Called after a pin or unpin made here that changed the set.
   * @returns Removes the listener.
   */
  onChange(listener) {
    this.#listeners.add(listener);
    return () => void this.#listeners.delete(listener);
  }
  #read() {
    return new Set(this.#storage.read(KEY, FORMAT).value);
  }
  #write(ids) {
    this.#storage.setItem(KEY, FORMAT.encode([...ids]));
    this.#listeners.forEach((listener) => listener());
  }
}
export {
  PinnedExtensions
};
