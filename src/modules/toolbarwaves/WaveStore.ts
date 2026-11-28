import type { ModuleContext } from '../../core/boot/Module.js';
import type { SaveOutcome } from '../../core/browser/SavingStorage.js';
import { StoredFormat, type Readout } from '../../core/browser/StoredFormat.js';
import type { ToolbarLists, WaveId } from './WaveStrategy.js';

export const WAVE_STORAGE_KEY = 'vivarcdi.toolbar-waves';

/** The chosen wave and the user's own toolbar lists kept before the first wave replaced them. */
export interface WaveState {
  wave: WaveId | null;
  backup: ToolbarLists | null;
}

const WAVES: readonly string[] = ['still-water', 'ripple', 'swell', 'breaking-wave'];

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

const isNames = (value: unknown): value is string[] => Array.isArray(value) && value.every((item) => typeof item === 'string');

const isLists = (value: unknown): value is ToolbarLists => isObject(value) && isNames(value['before']) && isNames(value['after']);

const isWave = (value: unknown): value is WaveId => typeof value === 'string' && WAVES.includes(value);

const EMPTY: WaveState = { wave: null, backup: null };

const FORMAT = new StoredFormat<WaveState>({
  empty: EMPTY,
  read: (data): Readout<WaveState> | null => {
    if (!isObject(data) || !(data['wave'] === null || isWave(data['wave'])) || !(data['backup'] === null || isLists(data['backup']))) {
      return null;
    }
    const backup = data['backup'];
    return {
      value: {
        wave: data['wave'],
        backup: backup === null ? null : { before: [...backup.before], after: [...backup.after] },
      },
      skipped: false,
    };
  },
});

export class WaveStore {
  #storage: ModuleContext['storage'];

  /**
   * Keeps the chosen wave and the backup of the user's lists across restarts.
   *
   * @param storage The module's versioned storage.
   */
  constructor(storage: ModuleContext['storage']) {
    this.#storage = storage;
  }

  /** @returns The saved state; the empty state when nothing is saved or its shape is wrong. */
  public read(): WaveState {
    const state = this.#storage.read(WAVE_STORAGE_KEY, FORMAT).value;
    return { wave: state.wave, backup: state.backup };
  }

  /**
   * @param state The state to keep.
   * @returns The outcome of the write; never rejects.
   */
  public save(state: WaveState): Promise<SaveOutcome> {
    return this.#storage.save(WAVE_STORAGE_KEY, FORMAT.encode(state));
  }
}
