import type { Logger } from '../support/Logger.js';
import type { SaveOutcome, SavingStorage, StorageMode } from './SavingStorage.js';
import type { StorageWatch } from './StoredFormat.js';

/** The `storage` event of another document that shares this `localStorage`. */
export interface LocalStorageEvent {
  readonly key: string | null;
  readonly newValue: string | null;
}

export interface LocalStorageEvents {
  addEventListener(type: 'storage', listener: (event: LocalStorageEvent) => void): void;
  removeEventListener(type: 'storage', listener: (event: LocalStorageEvent) => void): void;
}

export class LocalSavingStorage implements SavingStorage {
  public readonly mode: StorageMode = 'persistent';
  #storage: Storage;
  #logger: Logger;
  #events: LocalStorageEvents | null;
  #warned = false;
  #watchers = new Map<string, Set<StorageWatch>>();
  #listening = false;
  #onStorage = (event: LocalStorageEvent): void => this.#follow(event);

  /**
   * Adapts a working `localStorage` to `SavingStorage`.
   *
   * @param storage A `Storage` that accepted a probe write.
   * @param logger Logger for write failures.
   * @param events The window that tells when another document changes the storage, if any.
   */
  constructor(storage: Storage, logger: Logger, events: LocalStorageEvents | null = null) {
    this.#storage = storage;
    this.#logger = logger;
    this.#events = events;
  }

  /**
   * @param key A key.
   * @returns The saved text, or null.
   */
  public getItem(key: string): string | null {
    return this.#storage.getItem(key);
  }

  /**
   * Saves a text, ignoring the outcome.
   *
   * @param key A key.
   * @param value The text.
   */
  public setItem(key: string, value: string): void {
    void this.save(key, value);
  }

  /**
   * @param key A key.
   * @param value The text.
   * @returns `saved`, or `failed` when the write throws (for example a full quota).
   */
  public save(key: string, value: string): Promise<SaveOutcome> {
    try {
      this.#storage.setItem(key, value);
      return Promise.resolve('saved');
    } catch (error) {
      if (!this.#warned) {
        this.#warned = true;
        this.#logger.warn('could not save to localStorage: values last until Vivaldi restarts', error);
      }
      return Promise.resolve('failed');
    }
  }

  /**
   * Does nothing: every read already goes to `localStorage`.
   *
   * @returns A settled promise.
   */
  public reload(): Promise<void> {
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
  public watch(key: string, listener: StorageWatch): () => void {
    const watchers = this.#watchers.get(key) ?? new Set<StorageWatch>();
    watchers.add(listener);
    this.#watchers.set(key, watchers);
    this.#listen();
    return (): void => {
      watchers.delete(listener);
      if (watchers.size === 0) {
        this.#watchers.delete(key);
        if (this.#watchers.size === 0 && this.#listening) {
          this.#events?.removeEventListener('storage', this.#onStorage);
          this.#listening = false;
        }
      }
    };
  }

  #listen(): void {
    if (!this.#listening && this.#events !== null) {
      this.#events.addEventListener('storage', this.#onStorage);
      this.#listening = true;
    }
  }

  #follow(event: LocalStorageEvent): void {
    if (event.key === null) {
      [...this.#watchers.keys()].forEach((key) => this.#notify(key, null));
      return;
    }
    this.#notify(event.key, event.newValue);
  }

  #notify(key: string, text: string | null): void {
    this.#watchers.get(key)?.forEach((listener) => listener(text));
  }
}
