import { StoredFormat } from "../../core/browser/StoredFormat.js";
import { SpaceColors } from "./SpaceColor.js";
const SPACE_COLORS_KEY = "vivarcdi.spaceColors";
const OUTSIDE = "none";
const FORMAT = new StoredFormat({
  empty: {},
  read: (data) => {
    if (typeof data !== "object" || data === null || Array.isArray(data)) {
      return null;
    }
    const entries = Object.entries(data).map(([key, value]) => [key, SpaceColors.parse(value)]);
    const good = entries.filter((entry) => entry[1] !== null);
    return { value: Object.fromEntries(good), skipped: good.length < entries.length };
  }
});
class SpaceColorStore {
  static #instances = /* @__PURE__ */ new WeakMap();
  #storage;
  #logger;
  #colors;
  #listeners = /* @__PURE__ */ new Set();
  #warned = false;
  constructor(storage, logger) {
    this.#storage = storage;
    this.#logger = logger.child("space colors");
    const { value, skipped } = storage.read(SPACE_COLORS_KEY, FORMAT);
    this.#colors = new Map(Object.entries(value));
    if (skipped) {
      this.#logger.warn("a color that cannot be read was skipped");
    }
  }
  /**
   * The colors chosen for the workspaces, kept on this computer by workspace id, so that a rename
   * keeps them. There is one instance for each storage, so every module sees the changes of the others.
   *
   * @param storage The window storage.
   * @param logger Reports a color that cannot be read or saved.
   * @returns The colors.
   */
  static of(storage, logger) {
    const known = SpaceColorStore.#instances.get(storage);
    if (known !== void 0) {
      return known;
    }
    const created = new SpaceColorStore(storage, logger);
    SpaceColorStore.#instances.set(storage, created);
    return created;
  }
  /**
   * Reads the saved colors as they are now, for a page that does not own them.
   *
   * @param storage Where the colors are saved.
   * @returns The colors by workspace id; those that cannot be read are left out.
   */
  static saved(storage) {
    return storage.read(SPACE_COLORS_KEY, FORMAT).value;
  }
  /**
   * @param workspace A workspace id, or null for the area outside any workspace.
   * @returns Its color, or undefined when it has none.
   */
  get(workspace) {
    return this.#colors.get(workspace ?? OUTSIDE);
  }
  /**
   * Gives a workspace a color and tells the listeners at once.
   *
   * @param workspace A workspace id, or null for the area outside any workspace.
   * @param color The color.
   * @param options `fromSync` marks a change that came from the sync, which is not written back.
   * @returns The outcome of the save; never throws.
   */
  set(workspace, color, options = {}) {
    this.#colors.set(workspace ?? OUTSIDE, color);
    return this.#changed(workspace, options);
  }
  /**
   * Removes the color of a workspace and tells the listeners at once.
   *
   * @param workspace A workspace id, or null for the area outside any workspace.
   * @param options `fromSync` marks a change that came from the sync, which is not written back.
   * @returns The outcome of the save; never throws.
   */
  clear(workspace, options = {}) {
    this.#colors.delete(workspace ?? OUTSIDE);
    return this.#changed(workspace, options);
  }
  /**
   * @param listener Called after every change.
   * @returns The function that stops the listener.
   */
  onChange(listener) {
    this.#listeners.add(listener);
    return () => void this.#listeners.delete(listener);
  }
  async #changed(workspace, { fromSync = false }) {
    [...this.#listeners].forEach((listener) => listener({ workspace, fromSync }));
    const outcome = await this.#storage.save(SPACE_COLORS_KEY, FORMAT.encode(Object.fromEntries(this.#colors)));
    if (outcome === "failed" && !this.#warned) {
      this.#warned = true;
      this.#logger.warn("the colors of the workspaces are kept for this session only");
    }
    return outcome;
  }
}
export {
  SPACE_COLORS_KEY,
  SpaceColorStore
};
