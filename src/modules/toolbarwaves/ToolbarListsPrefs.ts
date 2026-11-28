import type { BrowserPrefs } from '../../core/browser/BrowserPrefs.js';
import { TOOLBAR_PREFS } from './ToolbarButtons.js';
import type { ToolbarLists } from './WaveStrategy.js';

const isNames = (value: unknown): value is string[] => Array.isArray(value) && value.every((item) => typeof item === 'string');

/** Reads, writes and follows the two toolbar lists in Vivaldi's preferences. */
export class ToolbarListsPrefs {
  readonly #prefs: BrowserPrefs;

  /**
   * @param prefs - Vivaldi's preferences.
   */
  constructor(prefs: BrowserPrefs) {
    this.#prefs = prefs;
  }

  /** Whether the lists can be written and followed from this document. */
  public get usable(): boolean {
    return this.#prefs.available && this.#prefs.canSet && this.#prefs.canFollow;
  }

  /**
   * @returns The two lists, or null when either is missing or is not a list of names.
   */
  public async read(): Promise<ToolbarLists | null> {
    const [before, after] = await Promise.all([this.#prefs.get(TOOLBAR_PREFS.before), this.#prefs.get(TOOLBAR_PREFS.after)]);
    return isNames(before) && isNames(after) ? { before: [...before], after: [...after] } : null;
  }

  /**
   * Writes the list above the strip, then the one below.
   *
   * @param lists - The lists to write.
   * @throws {Error} When the preferences refuse a write.
   */
  public write(lists: ToolbarLists): void {
    this.#prefs.set(TOOLBAR_PREFS.before, [...lists.before]);
    this.#prefs.set(TOOLBAR_PREFS.after, [...lists.after]);
  }

  /**
   * @param listener - Called after a change of either list.
   * @returns A function that stops following.
   */
  public follow(listener: () => void): () => void {
    const stops = [this.#prefs.onChange(TOOLBAR_PREFS.before, listener), this.#prefs.onChange(TOOLBAR_PREFS.after, listener)];
    return () => stops.forEach((stop) => stop());
  }
}
