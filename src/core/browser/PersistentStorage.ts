import type { Logger } from '../support/Logger.js';
import { LocalSavingStorage } from './LocalSavingStorage.js';
import type { SaveOutcome, SavingStorage, StorageMode } from './SavingStorage.js';
import type { StorageWatch, WatchingStorage } from './StoredFormat.js';

export type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>;

export interface StorageArea {
  get: (keys: string | string[] | null, callback: (items: Record<string, unknown>) => void) => void;
  set: (items: Record<string, unknown>, callback?: () => void) => void;
}

export interface StorageChange {
  newValue?: unknown;
}

export type StorageChangeListener = (changes: Record<string, StorageChange>, areaName: string) => void;

export interface StorageChangeEvent {
  addListener: (listener: StorageChangeListener) => void;
  removeListener: (listener: StorageChangeListener) => void;
}

export type StorageAreaName = 'local' | 'sync';

export interface StorageHost {
  storage?:
    | { local?: StorageArea | undefined; sync?: StorageArea | undefined; onChanged?: StorageChangeEvent | undefined }
    | undefined;
  runtime?: { lastError?: { message?: string } | undefined } | undefined;
}

const KEY_PREFIX = 'vivarcdi.';
const PROBE_KEY = 'vivarcdi.probe';
const OPEN_WARNINGS: Record<StorageAreaName, { missing: string; unreadable: string }> = {
  local: {
    missing: 'no persistent storage in this window: dates and folder states last until Vivaldi restarts',
    unreadable: 'chrome.storage.local cannot be read: dates and folder states last until Vivaldi restarts',
  },
  sync: {
    missing: 'no chrome.storage.sync in this window: what it keeps lasts until Vivaldi restarts',
    unreadable: 'chrome.storage.sync cannot be read: what it keeps lasts until Vivaldi restarts',
  },
};

export class PersistentStorage implements SavingStorage, WatchingStorage {
  public readonly mode: StorageMode;
  #cache: Map<string, string>;
  #area: StorageArea | null;
  #areaName: StorageAreaName | null;
  #host: StorageHost | undefined;
  #logger: Logger;
  #warned = false;
  #watchers = new Map<string, Set<StorageWatch>>();
  #onChanged: StorageChangeListener = (changes, areaName) => this.#follow(changes, areaName);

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
  constructor(initial: Map<string, string>, areaName: StorageAreaName | null, host: StorageHost | undefined, logger: Logger) {
    this.#cache = initial;
    this.#areaName = areaName;
    this.#area = PersistentStorage.#areaOf(host, areaName);
    this.mode = this.#area === null ? 'memory' : 'persistent';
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
  public static async open(document: Document, chromeApi: StorageHost | undefined, logger: Logger): Promise<SavingStorage> {
    const local = PersistentStorage.#workingLocalStorage(document);
    if (local !== null) {
      return new LocalSavingStorage(local, logger, document.defaultView ?? null);
    }
    return PersistentStorage.#openArea('local', chromeApi, logger);
  }

  /**
   * Opens the `chrome.storage.sync` area; without it, or when it cannot be read, values live in
   * memory until Vivaldi restarts.
   *
   * @param chromeApi The global `chrome` object, if any.
   * @param logger Logger for failures.
   * @returns The storage over the sync area.
   */
  public static openSync(chromeApi: StorageHost | undefined, logger: Logger): Promise<SavingStorage> {
    return PersistentStorage.#openArea('sync', chromeApi, logger);
  }

  static async #openArea(name: StorageAreaName, chromeApi: StorageHost | undefined, logger: Logger): Promise<SavingStorage> {
    const area = chromeApi?.storage?.[name];
    if (area === undefined) {
      logger.warn(OPEN_WARNINGS[name].missing);
      return new PersistentStorage(new Map(), null, chromeApi, logger);
    }
    try {
      const items = await PersistentStorage.#read(area, chromeApi);
      return new PersistentStorage(items, name, chromeApi, logger);
    } catch (error) {
      logger.warn(OPEN_WARNINGS[name].unreadable, error);
      return new PersistentStorage(new Map(), null, chromeApi, logger);
    }
  }

  /**
   * @param key A key.
   * @returns The saved text, or null.
   */
  public getItem(key: string): string | null {
    return this.#cache.get(key) ?? null;
  }

  /**
   * Saves a text, ignoring the outcome: in memory now, in the `chrome.storage` area right after.
   *
   * @param key A key.
   * @param value The text.
   */
  public setItem(key: string, value: string): void {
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
  public save(key: string, value: string): Promise<SaveOutcome> {
    this.#cache.set(key, value);
    const area = this.#area;
    if (area === null) {
      return Promise.resolve('memory');
    }
    return new Promise((resolve) => {
      try {
        area.set({ [key]: value }, () => {
          const error = this.#host?.runtime?.lastError;
          if (error) {
            this.#warn(new Error(error.message));
            resolve('failed');
            return;
          }
          resolve('saved');
        });
      } catch (error) {
        this.#warn(error);
        resolve('failed');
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
  public watch(key: string, listener: StorageWatch): () => void {
    const watchers = this.#watchers.get(key) ?? new Set<StorageWatch>();
    watchers.add(listener);
    this.#watchers.set(key, watchers);
    return (): void => {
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
  public async reload(key: string): Promise<void> {
    const area = this.#area;
    if (area === null) {
      return;
    }
    const previous = this.getItem(key);
    try {
      const items = await PersistentStorage.#read(area, this.#host, key);
      const value = items.get(key);
      if (value === undefined) {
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

  static #areaOf(host: StorageHost | undefined, name: StorageAreaName | null): StorageArea | null {
    return name === null ? null : (host?.storage?.[name] ?? null);
  }

  static #workingLocalStorage(document: Document): Storage | null {
    try {
      const storage = document.defaultView?.localStorage ?? null;
      storage?.setItem(PROBE_KEY, '1');
      storage?.removeItem(PROBE_KEY);
      return storage;
    } catch {
      return null;
    }
  }

  static #read(area: StorageArea, host: StorageHost | undefined, key: string | null = null): Promise<Map<string, string>> {
    return new Promise((resolve, reject) => {
      area.get(key, (items) => {
        const error = host?.runtime?.lastError;
        if (error) {
          reject(new Error(error.message));
          return;
        }
        const saved = Object.entries(items ?? {}).filter((entry): entry is [string, string] => entry[0].startsWith(KEY_PREFIX) && typeof entry[1] === 'string');
        resolve(new Map(saved));
      });
    });
  }

  #follow(changes: Record<string, StorageChange>, areaName: string): void {
    if (areaName !== this.#areaName) {
      return;
    }
    for (const [key, change] of Object.entries(changes)) {
      if (!key.startsWith(KEY_PREFIX)) {
        continue;
      }
      const previous = this.getItem(key);
      if (change.newValue === undefined) {
        this.#cache.delete(key);
      } else if (typeof change.newValue === 'string') {
        this.#cache.set(key, change.newValue);
      }
      const next = this.getItem(key);
      if (next !== previous) {
        this.#notify(key, next);
      }
    }
  }

  #notify(key: string, text: string | null): void {
    this.#watchers.get(key)?.forEach((listener) => listener(text));
  }

  #warn(error: unknown): void {
    if (!this.#warned) {
      this.#warned = true;
      this.#logger.warn(`could not save to chrome.storage.${this.#areaName}: values last until Vivaldi restarts`, error);
    }
  }
}
