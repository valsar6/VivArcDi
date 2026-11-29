import { StoredFormat } from "../../core/browser/StoredFormat.js";
const WAVE_STORAGE_KEY = "vivarcdi.toolbar-waves";
const WAVES = ["still-water", "ripple", "swell", "breaking-wave"];
const isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
const isNames = (value) => Array.isArray(value) && value.every((item) => typeof item === "string");
const isLists = (value) => isObject(value) && isNames(value["before"]) && isNames(value["after"]);
const isWave = (value) => typeof value === "string" && WAVES.includes(value);
const EMPTY = { wave: null, backup: null };
const FORMAT = new StoredFormat({
  empty: EMPTY,
  read: (data) => {
    if (!isObject(data) || !(data["wave"] === null || isWave(data["wave"])) || !(data["backup"] === null || isLists(data["backup"]))) {
      return null;
    }
    const backup = data["backup"];
    return {
      value: {
        wave: data["wave"],
        backup: backup === null ? null : { before: [...backup.before], after: [...backup.after] }
      },
      skipped: false
    };
  }
});
class WaveStore {
  #storage;
  /**
   * Keeps the chosen wave and the backup of the user's lists across restarts.
   *
   * @param storage The module's versioned storage.
   */
  constructor(storage) {
    this.#storage = storage;
  }
  /** @returns The saved state; the empty state when nothing is saved or its shape is wrong. */
  read() {
    const state = this.#storage.read(WAVE_STORAGE_KEY, FORMAT).value;
    return { wave: state.wave, backup: state.backup };
  }
  /**
   * @param state The state to keep.
   * @returns The outcome of the write; never rejects.
   */
  save(state) {
    return this.#storage.save(WAVE_STORAGE_KEY, FORMAT.encode(state));
  }
}
export {
  WAVE_STORAGE_KEY,
  WaveStore
};
