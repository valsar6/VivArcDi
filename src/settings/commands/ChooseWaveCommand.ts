import type { WavesApi } from '../../modules/settingspage/bridge/WavesProtocol.js';
import type { CommandOutcome } from './CommandOutcome.js';
import type { SettingsCommand } from './SettingsCommand.js';

/** Chooses a wave; the confirmation step belongs to the section, which passes its answer. */
export class ChooseWaveCommand implements SettingsCommand {
  public readonly id = 'choose-wave';

  readonly #waves: Pick<WavesApi, 'choose'>;
  readonly #wave: string;
  readonly #confirmed: boolean;

  /**
   * @param waves The waves, over the bridge.
   * @param wave The wave to choose.
   * @param confirmed Whether the user confirmed the replacement of the buttons.
   */
  constructor(waves: Pick<WavesApi, 'choose'>, wave: string, confirmed: boolean) {
    this.#waves = waves;
    this.#wave = wave;
    this.#confirmed = confirmed;
  }

  public unavailableReason(): string | null {
    return null;
  }

  public async execute(): Promise<CommandOutcome> {
    try {
      await this.#waves.choose(this.#wave, { confirmed: this.#confirmed });
      return { kind: 'done' };
    } catch (error) {
      return { kind: 'failed', message: error instanceof Error ? error.message : String(error) };
    }
  }

  public async undo(): Promise<void> {
    await Promise.resolve();
  }
}
