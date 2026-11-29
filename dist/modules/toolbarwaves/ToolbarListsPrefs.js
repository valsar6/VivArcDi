import { TOOLBAR_PREFS } from "./ToolbarButtons.js";
const isNames = (value) => Array.isArray(value) && value.every((item) => typeof item === "string");
class ToolbarListsPrefs {
  #prefs;
  /**
   * @param prefs - Vivaldi's preferences.
   */
  constructor(prefs) {
    this.#prefs = prefs;
  }
  /** Whether the lists can be written and followed from this document. */
  get usable() {
    return this.#prefs.available && this.#prefs.canSet && this.#prefs.canFollow;
  }
  /**
   * @returns The two lists, or null when either is missing or is not a list of names.
   */
  async read() {
    const [before, after] = await Promise.all([this.#prefs.get(TOOLBAR_PREFS.before), this.#prefs.get(TOOLBAR_PREFS.after)]);
    return isNames(before) && isNames(after) ? { before: [...before], after: [...after] } : null;
  }
  /**
   * Writes the list above the strip, then the one below.
   *
   * @param lists - The lists to write.
   * @throws {Error} When the preferences refuse a write.
   */
  write(lists) {
    this.#prefs.set(TOOLBAR_PREFS.before, [...lists.before]);
    this.#prefs.set(TOOLBAR_PREFS.after, [...lists.after]);
  }
  /**
   * @param listener - Called after a change of either list.
   * @returns A function that stops following.
   */
  follow(listener) {
    const stops = [this.#prefs.onChange(TOOLBAR_PREFS.before, listener), this.#prefs.onChange(TOOLBAR_PREFS.after, listener)];
    return () => stops.forEach((stop) => stop());
  }
}
export {
  ToolbarListsPrefs
};
