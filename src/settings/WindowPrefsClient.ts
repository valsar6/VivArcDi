import { WINDOW_PREFS_CHANNEL } from '../modules/settingspage/bridge/WindowPrefsProtocol.js';
import type { WindowPrefsApi } from '../modules/settingspage/bridge/WindowPrefsProtocol.js';
import type { BridgeCaller } from './BridgeCaller.js';

/** Page side of the window-preferences channel: `get` and `set` of an allow-listed key, as promises. */
export class WindowPrefsClient implements WindowPrefsApi {
  readonly #caller: BridgeCaller;

  /** @param caller The page's bridge. */
  constructor(caller: BridgeCaller) {
    this.#caller = caller;
  }

  /**
   * @param key The preference to read.
   * @returns Its value, undefined when the window has none.
   * @throws {BridgeCallError} When the window refuses the key or cannot read.
   */
  public get(key: string): Promise<unknown> {
    return this.#caller.call(WINDOW_PREFS_CHANNEL, 'get', { key });
  }

  /**
   * @param key The preference to write.
   * @param value The new value.
   * @throws {BridgeCallError} When the window refuses the key, is private or cannot write.
   */
  public async set(key: string, value: unknown): Promise<void> {
    await this.#caller.call(WINDOW_PREFS_CHANNEL, 'set', { key, value });
  }
}
