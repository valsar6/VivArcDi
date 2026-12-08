import { StoredFormat, type Readout, type VersionedStorage } from '../../core/browser/StoredFormat.js';

const KEY = 'vivarcdi.pinnedExtensions';

const FORMAT = new StoredFormat<string[]>({
  empty: [],
  read: (data): Readout<string[]> | null => {
    if (!Array.isArray(data)) {
      return null;
    }
    const ids = data.filter((id): id is string => typeof id === 'string');
    return { value: ids, skipped: ids.length < data.length };
  },
});

export class PinnedExtensions {
  #storage: VersionedStorage;
  #listeners = new Set<() => void>();

  /**
   * The ids of the extensions the user pinned to the address field. An id whose extension is not
   * installed stays: only `unpin` removes one.
   *
   * @param storage Where the ids are kept.
   */
  constructor(storage: VersionedStorage) {
    this.#storage = storage;
  }

  /** @returns The pinned ids, in the order they were pinned. */
  public ids(): readonly string[] {
    return [...this.#read()];
  }

  /**
   * @param id An extension id.
   * @returns Whether it is pinned.
   */
  public has(id: string): boolean {
    return this.#read().has(id);
  }

  /**
   * @param id The extension to pin.
   */
  public pin(id: string): void {
    const ids = this.#read();
    if (!ids.has(id)) {
      this.#write(ids.add(id));
    }
  }

  /**
   * @param id The extension to unpin.
   */
  public unpin(id: string): void {
    const ids = this.#read();
    if (ids.delete(id)) {
      this.#write(ids);
    }
  }

  /**
   * @param listener Called after a pin or unpin made here that changed the set.
   * @returns Removes the listener.
   */
  public onChange(listener: () => void): () => void {
    this.#listeners.add(listener);
    return () => void this.#listeners.delete(listener);
  }

  #read(): Set<string> {
    return new Set(this.#storage.read(KEY, FORMAT).value);
  }

  #write(ids: Set<string>): void {
    this.#storage.setItem(KEY, FORMAT.encode([...ids]));
    this.#listeners.forEach((listener) => listener());
  }
}
