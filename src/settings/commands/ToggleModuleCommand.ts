import type { SettingsChoices } from '../SettingsChoices.js';
import type { CommandOutcome } from './CommandOutcome.js';
import type { SettingsCommand } from './SettingsCommand.js';

/** Writes the `enabled` choice of one module; the notice of spec 041 already tells the user of a failure. */
export class ToggleModuleCommand implements SettingsCommand {
  public readonly id = 'toggle-module';

  readonly #choices: Pick<SettingsChoices, 'set'>;
  readonly #module: string;
  readonly #enabled: boolean;

  /**
   * @param choices Where the choice is saved.
   * @param module The module id.
   * @param enabled The new state.
   */
  constructor(choices: Pick<SettingsChoices, 'set'>, module: string, enabled: boolean) {
    this.#choices = choices;
    this.#module = module;
    this.#enabled = enabled;
  }

  public unavailableReason(): string | null {
    return null;
  }

  public async execute(): Promise<CommandOutcome> {
    const saved = await this.#choices.set({ modules: { [this.#module]: this.#enabled } });
    return saved === 'failed' ? { kind: 'failed', message: '' } : { kind: 'done' };
  }

  public async undo(): Promise<void> {
    await Promise.resolve();
  }
}
