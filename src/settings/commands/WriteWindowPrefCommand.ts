import { PRIVATE } from '../../modules/settingspage/bridge/WindowPrefsProtocol.js';
import type { WindowPrefsApi } from '../../modules/settingspage/bridge/WindowPrefsProtocol.js';
import { BridgeCallError } from '../BridgeCaller.js';
import type { CommandOutcome } from './CommandOutcome.js';
import type { SettingsCommand } from './SettingsCommand.js';

export const SAVE_FAILED_TEXT = 'The preference could not be saved.';

/** Writes one window preference over the bridge. */
export class WriteWindowPrefCommand implements SettingsCommand {
  public readonly id = 'write-window-pref';

  readonly #prefs: WindowPrefsApi;
  readonly #key: string;
  readonly #value: unknown;

  /**
   * @param prefs The window preferences, over the bridge.
   * @param key The preference to write.
   * @param value The new value.
   */
  constructor(prefs: WindowPrefsApi, key: string, value: unknown) {
    this.#prefs = prefs;
    this.#key = key;
    this.#value = value;
  }

  public unavailableReason(): string | null {
    return null;
  }

  public async execute(): Promise<CommandOutcome> {
    try {
      await this.#prefs.set(this.#key, this.#value);
      return { kind: 'done' };
    } catch (error) {
      const message = error instanceof Error && error.message !== '' ? error.message : SAVE_FAILED_TEXT;
      return error instanceof BridgeCallError && error.kind === PRIVATE ? { kind: 'private', message } : { kind: 'failed', message };
    }
  }

  public async undo(): Promise<void> {
    await Promise.resolve();
  }
}
