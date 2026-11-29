import type { SaveOutcome } from '../core/browser/SavingStorage.js';
import { StoredFormat, type Readout, type VersionedStorage } from '../core/browser/StoredFormat.js';

export const SETTINGS_KEY = 'vivarcdi.settings';

export const DEFAULT_WAVES = 'still-water';

/** What the settings page keeps: the chosen wave layout and a switch per module. */
export interface StoredChoices {
  waves: string;
  modules: Record<string, boolean>;
}

/** The part of the choices a save changes; module switches are merged into the saved ones. */
export interface ChoicesPatch {
  waves?: string;
  modules?: Record<string, boolean>;
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

const switchesOf = (value: Record<string, unknown>): Readout<Record<string, boolean>> => {
  const modules: Record<string, boolean> = {};
  let skipped = false;
  for (const [id, enabled] of Object.entries(value)) {
    if (typeof enabled === 'boolean') {
      modules[id] = enabled;
    } else {
      skipped = true;
    }
  }
  return { value: modules, skipped };
};

const defaults = (): StoredChoices => ({ waves: DEFAULT_WAVES, modules: {} });

const FORMAT = new StoredFormat<StoredChoices>({
  empty: defaults(),
  read: (data): Readout<StoredChoices> | null => {
    if (!isObject(data) || typeof data['waves'] !== 'string' || !isObject(data['modules'])) {
      return null;
    }
    const switches = switchesOf(data['modules']);
    return { value: { waves: data['waves'], modules: switches.value }, skipped: switches.skipped };
  },
});

export class SettingsChoices {
  #storage: VersionedStorage;
  #priv: boolean;
  #shown: StoredChoices | null = null;

  /**
   * The choices of the settings page over `vivarcdi.settings`. A save that fails or stays in
   * memory never changes what `read` gives back.
   *
   * @param storage The versioned storage of the page; its failure notice is the one of 041.
   * @param priv True in a private window, where nothing is written.
   */
  constructor(storage: VersionedStorage, priv: boolean) {
    this.#storage = storage;
    this.#priv = priv;
  }

  /** @returns The choices; the defaults when nothing is saved or the saved value breaks its schema. */
  public read(): Promise<StoredChoices> {
    this.#shown ??= this.#storage.read(SETTINGS_KEY, FORMAT).value;
    return Promise.resolve({ waves: this.#shown.waves, modules: { ...this.#shown.modules } });
  }

  /**
   * @param patch What to change.
   * @returns `saved` when written, `failed` when the write failed, `memory` in a private window or
   * without a medium; never rejects.
   */
  public async set(patch: ChoicesPatch): Promise<SaveOutcome> {
    if (this.#priv) {
      return 'memory';
    }
    const current = await this.read();
    const merged: StoredChoices = { waves: patch.waves ?? current.waves, modules: { ...current.modules, ...patch.modules } };
    const outcome = await this.#storage.save(SETTINGS_KEY, FORMAT.encode(merged));
    if (outcome !== 'failed') {
      this.#shown = merged;
    }
    return outcome;
  }
}
