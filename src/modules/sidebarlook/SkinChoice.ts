import type { SaveOutcome } from '../../core/browser/SavingStorage.js';
import { StoredFormat } from '../../core/browser/StoredFormat.js';
import type { Readout, VersionedStorage } from '../../core/browser/StoredFormat.js';
import type { Logger } from '../../core/support/Logger.js';
import { Palettes } from '../../shared/look/Palettes.js';

export const SKIN_KEY = 'vivarcdi.skin';

/** `vivaldi`: the colors of the active Vivaldi theme; `palette`: the theme palette or the `palette` option. */
export type Skin = 'vivaldi' | 'palette';

const PALETTE: Skin = 'palette';

const FORMAT = new StoredFormat<Skin | null>({
  empty: null,
  read: (data): Readout<Skin | null> | null => {
    if (data === null || data === Palettes.vivaldiName || data === PALETTE) {
      return { value: data, skipped: false };
    }
    return null;
  },
});

/**
 * The skin chosen in Settings, stored under `vivarcdi.skin`: read and followed by the window and
 * written by the settings page. It wins over the `palette` option of `sidebar-look`.
 */
export class SkinChoice {
  static #instances = new WeakMap<VersionedStorage, SkinChoice>();

  #storage: VersionedStorage;
  #logger: Logger;
  #listeners = new Set<() => void>();
  #stop: (() => void) | null = null;
  #warned = false;

  private constructor(storage: VersionedStorage, logger: Logger) {
    this.#storage = storage;
    this.#logger = logger.child('skin');
  }

  /**
   * The stored skin, one instance for each storage so that every module of a window sees the same.
   *
   * @param storage The window or settings page storage.
   * @param logger Reports a choice that cannot be saved.
   * @returns The stored skin.
   */
  public static of(storage: VersionedStorage, logger: Logger): SkinChoice {
    const known = SkinChoice.#instances.get(storage);
    if (known !== undefined) {
      return known;
    }
    const created = new SkinChoice(storage, logger);
    SkinChoice.#instances.set(storage, created);
    return created;
  }

  /**
   * @returns The stored skin, or null when nothing was chosen and the option decides.
   */
  public get(): Skin | null {
    return this.#storage.read(SKIN_KEY, FORMAT).value;
  }

  /**
   * Stores a skin and tells the listeners at once.
   *
   * @param skin The skin to store.
   * @returns The outcome of the save; never rejects.
   */
  public async set(skin: Skin): Promise<SaveOutcome> {
    this.#notify();
    const outcome = await this.#storage.save(SKIN_KEY, FORMAT.encode(skin));
    if (outcome === 'failed' && !this.#warned) {
      this.#warned = true;
      this.#logger.warn('the skin is kept for this session only');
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
  public onChange(listener: () => void): () => void {
    this.#listeners.add(listener);
    this.#stop ??= this.#storage.watch(SKIN_KEY, () => this.#notify());
    return (): void => {
      this.#listeners.delete(listener);
      if (this.#listeners.size === 0) {
        this.#stop?.();
        this.#stop = null;
      }
    };
  }

  #notify(): void {
    [...this.#listeners].forEach((listener) => listener());
  }
}
