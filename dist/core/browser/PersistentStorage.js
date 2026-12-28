import { LocalSavingStorage } from "./LocalSavingStorage.js";
const KEY_PREFIX = "vivarcdi.";
const PROBE_KEY = "vivarcdi.probe";
const OPEN_WARNINGS = {
  local: {
    missing: "no persistent storage in this window: dates and folder states last until Vivaldi restarts",
    unreadable: "chrome.storage.local cannot be read: dates and folder states last until Vivaldi restarts"
  },
  sync: {
    missing: "no chrome.storage.sync in this window: what it keeps lasts until Vivaldi restarts",
    unreadable: "chrome.storage.sync cannot be read: what it keeps lasts until Vivaldi restarts"
  }
};
class PersistentStorage {
  mode;
  #cache;
  #area;
  #areaName;
  #host;
  #logger;
  #warned = false;
  #watchers = /* @__PURE__ */ new Map();
  #onChanged = (changes, areaName) => this.#follow(changes, areaName);
  /**
   * Strings that survive a restart of Vivaldi, readable and writable without waiting. Everything
   * VivArcDi saved is read once when it starts and kept in memory; a write changes the memory at
   * once and reaches its `chrome.storage` area right after. A change another window makes to that
   * area updates the memory too; that listener lives as long as the window.
   * Use `open` or `openSync`, which choose the medium.
   *
   * @param initial What was saved before.
   * @param areaName The `chrome.storage` area to write to, or null to keep values in memory only.
   * @param host The `chrome` object that holds the area and `runtime.lastError`.
   * @param logger Logger for write failures.
   */
  constructor(initial, areaName, host, logger) {
    this.#cache = initial;
    this.#areaName = areaName;
    this.#area = PersistentStorage.#areaOf(host, areaName);
    this.mode = this.#area === null ? "memory" : "persistent";
    this.#host = host;
    this.#logger = logger;
    if (this.#area !== null) {
      host?.storage?.onChanged?.addListener(this.#onChanged);
    }
  }
  /**
   * Opens the best storage the interface offers. Vivaldi 8.2's `window.html` has no usable
   * `localStorage`, so `chrome.storage.local` comes next; with neither, values live in memory
   * until Vivaldi restarts.
   *
   * @param document The browser window document.
   * @param chromeApi The global `chrome` object, if any.
   * @param logger Logger for failures.
   * @returns The storage to give to modules.
   */
  static async open(document, chromeApi, logger) {
    const local = PersistentStorage.#workingLocalStorage(document);
    if (local !== null) {
      return new LocalSavingStorage(local, logger, document.defaultView ?? null);
    }
    return PersistentStorage.#openArea("local", chromeApi, logger);
  }
  /**
   * Opens the `chrome.storage.sync` area; without it, or when it cannot be read, values live in
   * memory until Vivaldi restarts.
   *
   * @param chromeApi The global `chrome` object, if any.
   * @param logger Logger for failures.
   * @returns The storage over the sync area.
   */
  static openSync(chromeApi, logger) {
    return PersistentStorage.#openArea("sync", chromeApi, logger);
  }
  static async #openArea(name, chromeApi, logger) {
    const area = chromeApi?.storage?.[name];
    if (area === void 0) {
      logger.warn(OPEN_WARNINGS[name].missing);
      return new PersistentStorage(/* @__PURE__ */ new Map(), null, chromeApi, logger);
    }
    try {
      const items = await PersistentStorage.#read(area, chromeApi);
      return new PersistentStorage(items, name, chromeApi, logger);
    } catch (error) {
      logger.warn(OPEN_WARNINGS[name].unreadable, error);
      return new PersistentStorage(/* @__PURE__ */ new Map(), null, chromeApi, logger);
    }
  }
  /**
   * @param key A key.
   * @returns The saved text, or null.
   */
  getItem(key) {
    return this.#cache.get(key) ?? null;
  }
  /**
   * Saves a text, ignoring the outcome: in memory now, in the `chrome.storage` area right after.
   *
   * @param key A key.
   * @param value The text.
   */
  setItem(key, value) {
    void this.save(key, value);
  }
  /**
   * Saves a text: in memory now, in the `chrome.storage` area right after. A failed write keeps the
   * value in memory.
   *
   * @param key A key.
   * @param value The text.
   * @returns `saved` when the write is confirmed, `failed` when it is refused or throws, `memory`
   * when there is no area; never rejects.
   */
  save(key, value) {
    this.#cache.set(key, value);
    const area = this.#area;
    if (area === null) {
      return Promise.resolve("memory");
    }
    return new Promise((resolve) => {
      try {
        area.set({ [key]: value }, () => {
          const error = this.#host?.runtime?.lastError;
          if (error) {
            this.#warn(new Error(error.message));
            resolve("failed");
            return;
          }
          resolve("saved");
        });
      } catch (error) {
        this.#warn(error);
        resolve("failed");
      }
    });
  }
  /**
   * Calls a listener when the text of a key changes from outside this storage: written by another
   * document, or taken from the medium again by `reload`. A value saved through this storage is
   * written first, so its own change does not call the listener.
   *
   * @param key A key.
   * @param listener Receives the new text, or null when the key is gone.
   * @returns The function that stops watching.
   */
  watch(key, listener) {
    const watchers = this.#watchers.get(key) ?? /* @__PURE__ */ new Set();
    watchers.add(listener);
    this.#watchers.set(key, watchers);
    return () => {
      watchers.delete(listener);
      if (watchers.size === 0) {
        this.#watchers.delete(key);
      }
    };
  }
  /**
   * Reads one key of the `chrome.storage` area into memory; without an area it does nothing.
   *
   * @param key A key.
   * @returns Settles after the read; never rejects, and a failed read leaves memory as it is.
   */
  async reload(key) {
    const area = this.#area;
    if (area === null) {
      return;
    }
    const previous = this.getItem(key);
    try {
      const items = await PersistentStorage.#read(area, this.#host, key);
      const value = items.get(key);
      if (value === void 0) {
        this.#cache.delete(key);
      } else {
        this.#cache.set(key, value);
      }
      const next = this.getItem(key);
      if (next !== previous) {
        this.#notify(key, next);
      }
    } catch (error) {
      this.#logger.warn(`could not read ${key} from chrome.storage.${this.#areaName}`, error);
    }
  }
  static #areaOf(host, name) {
    return name === null ? null : host?.storage?.[name] ?? null;
  }
  static #workingLocalStorage(document) {
    try {
      const storage = document.defaultView?.localStorage ?? null;
      storage?.setItem(PROBE_KEY, "1");
      storage?.removeItem(PROBE_KEY);
      return storage;
    } catch {
      return null;
    }
  }
  static #read(area, host, key = null) {
    return new Promise((resolve, reject) => {
      area.get(key, (items) => {
        const error = host?.runtime?.lastError;
        if (error) {
          reject(new Error(error.message));
          return;
        }
        const saved = Object.entries(items ?? {}).filter((entry) => entry[0].startsWith(KEY_PREFIX) && typeof entry[1] === "string");
        resolve(new Map(saved));
      });
    });
  }
  #follow(changes, areaName) {
    if (areaName !== this.#areaName) {
      return;
    }
    for (const [key, change] of Object.entries(changes)) {
      if (!key.startsWith(KEY_PREFIX)) {
        continue;
      }
      const previous = this.getItem(key);
      if (change.newValue === void 0) {
        this.#cache.delete(key);
      } else if (typeof change.newValue === "string") {
        this.#cache.set(key, change.newValue);
      }
      const next = this.getItem(key);
      if (next !== previous) {
        this.#notify(key, next);
      }
    }
  }
  #notify(key, text) {
    this.#watchers.get(key)?.forEach((listener) => listener(text));
  }
  #warn(error) {
    if (!this.#warned) {
      this.#warned = true;
      this.#logger.warn(`could not save to chrome.storage.${this.#areaName}: values last until Vivaldi restarts`, error);
    }
  }
}
export {
  PersistentStorage
};
