import { StoredFormat } from "../core/browser/StoredFormat.js";
const SETTINGS_KEY = "vivarcdi.settings";
const DEFAULT_WAVES = "still-water";
const isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
const switchesOf = (value) => {
  const modules = {};
  let skipped = false;
  for (const [id, enabled] of Object.entries(value)) {
    if (typeof enabled === "boolean") {
      modules[id] = enabled;
    } else {
      skipped = true;
    }
  }
  return { value: modules, skipped };
};
const defaults = () => ({ waves: DEFAULT_WAVES, modules: {} });
const FORMAT = new StoredFormat({
  empty: defaults(),
  read: (data) => {
    if (!isObject(data) || typeof data["waves"] !== "string" || !isObject(data["modules"])) {
      return null;
    }
    const switches = switchesOf(data["modules"]);
    return { value: { waves: data["waves"], modules: switches.value }, skipped: switches.skipped };
  }
});
class SettingsChoices {
  #storage;
  #priv;
  #shown = null;
  /**
   * The choices of the settings page over `vivarcdi.settings`. A save that fails or stays in
   * memory never changes what `read` gives back.
   *
   * @param storage The versioned storage of the page; its failure notice is the one of 041.
   * @param priv True in a private window, where nothing is written.
   */
  constructor(storage, priv) {
    this.#storage = storage;
    this.#priv = priv;
  }
  /** @returns The choices; the defaults when nothing is saved or the saved value breaks its schema. */
  read() {
    this.#shown ??= this.#storage.read(SETTINGS_KEY, FORMAT).value;
    return Promise.resolve({ waves: this.#shown.waves, modules: { ...this.#shown.modules } });
  }
  /**
   * @param patch What to change.
   * @returns `saved` when written, `failed` when the write failed, `memory` in a private window or
   * without a medium; never rejects.
   */
  async set(patch) {
    if (this.#priv) {
      return "memory";
    }
    const current = await this.read();
    const merged = { waves: patch.waves ?? current.waves, modules: { ...current.modules, ...patch.modules } };
    const outcome = await this.#storage.save(SETTINGS_KEY, FORMAT.encode(merged));
    if (outcome !== "failed") {
      this.#shown = merged;
    }
    return outcome;
  }
}
export {
  DEFAULT_WAVES,
  SETTINGS_KEY,
  SettingsChoices
};
