import { StoredFormat } from "../../core/browser/StoredFormat.js";
import { Palettes } from "../../shared/look/Palettes.js";
const SKIN_KEY = "vivarcdi.skin";
const PALETTE = "palette";
const FORMAT = new StoredFormat({
  empty: null,
  read: (data) => {
    if (data === null || data === Palettes.vivaldiName || data === PALETTE) {
      return { value: data, skipped: false };
    }
    return null;
  }
});
class SkinChoice {
  static #instances = /* @__PURE__ */ new WeakMap();
  #storage;
  #logger;
  #listeners = /* @__PURE__ */ new Set();
  #stop = null;
  #warned = false;
  constructor(storage, logger) {
    this.#storage = storage;
    this.#logger = logger.child("skin");
  }
  /**
   * The stored skin, one instance for each storage so that every module of a window sees the same.
   *
   * @param storage The window or settings page storage.
   * @param logger Reports a choice that cannot be saved.
   * @returns The stored skin.
   */
  static of(storage, logger) {
    const known = SkinChoice.#instances.get(storage);
    if (known !== void 0) {
      return known;
    }
    const created = new SkinChoice(storage, logger);
    SkinChoice.#instances.set(storage, created);
    return created;
  }
  /**
   * @returns The stored skin, or null when nothing was chosen and the option decides.
   */
  get() {
    return this.#storage.read(SKIN_KEY, FORMAT).value;
  }
  /**
   * Stores a skin and tells the listeners at once.
   *
   * @param skin The skin to store.
   * @returns The outcome of the save; never rejects.
   */
  async set(skin) {
    this.#notify();
    const outcome = await this.#storage.save(SKIN_KEY, FORMAT.encode(skin));
    if (outcome === "failed" && !this.#warned) {
      this.#warned = true;
      this.#logger.warn("the skin is kept for this session only");
    }
    return outcome;
  }
  /**
   * Calls a listener after every change, also one written by another document, such as the
   * settings page.
   *
   * @param listener Called after the change.
   * @returns The function that stops the listener.
   */
  onChange(listener) {
    this.#listeners.add(listener);
    this.#stop ??= this.#storage.watch(SKIN_KEY, () => this.#notify());
    return () => {
      this.#listeners.delete(listener);
      if (this.#listeners.size === 0) {
        this.#stop?.();
        this.#stop = null;
      }
    };
  }
  #notify() {
    [...this.#listeners].forEach((listener) => listener());
  }
}
export {
  SKIN_KEY,
  SkinChoice
};
