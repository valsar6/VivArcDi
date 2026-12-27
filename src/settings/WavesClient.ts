import { UNAVAILABLE } from '../modules/settingspage/bridge/BridgeProtocol.js';
import { WAVES_CHANGED, WAVES_CHANNEL } from '../modules/settingspage/bridge/WavesProtocol.js';
import type { WaveInfo, WavesApi } from '../modules/settingspage/bridge/WavesProtocol.js';
import { BridgeCallError } from './BridgeCaller.js';
import type { BridgeCaller } from './BridgeCaller.js';

/** Page side of the waves channel: the five names of the waves service, as promises. */
export class WavesClient implements WavesApi {
  readonly #caller: BridgeCaller;

  /** @param caller The page's bridge. */
  constructor(caller: BridgeCaller) {
    this.#caller = caller;
  }

  /** @returns The waves, in display order. */
  public async waves(): Promise<readonly WaveInfo[]> {
    return (await this.#caller.call(WAVES_CHANNEL, 'list')) as readonly WaveInfo[];
  }

  /** @returns The id of the current wave, or null. */
  public async current(): Promise<string | null> {
    return (await this.#caller.call(WAVES_CHANNEL, 'current')) as string | null;
  }

  /**
   * @param id The wave the user wants.
   * @returns Whether choosing it needs the user's confirmation.
   */
  public async needsConfirmation(id: string): Promise<boolean> {
    return (await this.#caller.call(WAVES_CHANNEL, 'needsConfirmation', { id })) as boolean;
  }

  /**
   * @param id The wave to choose.
   * @param choice Whether the user confirmed.
   * @throws {BridgeCallError} With a readable message when the window refuses.
   */
  public async choose(id: string, choice: { readonly confirmed: boolean }): Promise<void> {
    await this.#caller.call(WAVES_CHANNEL, 'choose', { id, confirmed: choice.confirmed });
  }

  /**
   * @param listener Called with the current wave each time it changes.
   * @returns A function that removes the listener.
   */
  public onChange(listener: (current: string | null) => void): () => void {
    return this.#caller.listen(WAVES_CHANGED, (message) => listener(typeof message['current'] === 'string' ? message['current'] : null));
  }

  /** @returns Whether the window publishes the waves service; false when it answers `unavailable`. */
  public async available(): Promise<boolean> {
    try {
      await this.waves();
      return true;
    } catch (error) {
      if (error instanceof BridgeCallError && error.kind === UNAVAILABLE) {
        return false;
      }
      throw error;
    }
  }
}
