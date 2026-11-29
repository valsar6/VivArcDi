import type { Logger } from '../../core/support/Logger.js';
import type { CommandOutcome } from './CommandOutcome.js';
import type { CommandView } from './CommandView.js';
import type { SettingsCommand } from './SettingsCommand.js';

export const ACTION_FAILED_TEXT = 'The action could not be done.';

/** The Invoker: runs a command and owns the undo, the restore of the widget and the message. */
export class CommandRunner {
  readonly #logger: Logger;

  /** @param logger Receives the warning when an undo fails. */
  constructor(logger: Logger) {
    this.#logger = logger.child('CommandRunner');
  }

  /**
   * Runs a command unless it is unavailable, undoes it after a failure, puts the widget back when
   * nothing was kept, and shows the outcome's message once.
   *
   * @param command The action.
   * @param view Where to restore the widget and show the message.
   * @returns The outcome; never rejects.
   */
  public async run(command: SettingsCommand, view: CommandView): Promise<CommandOutcome> {
    const reason = command.unavailableReason();
    const outcome: CommandOutcome = reason === null ? await this.#execute(command) : { kind: 'refused', message: reason };
    if (outcome.kind === 'failed') {
      await this.#undo(command);
    }
    if (outcome.kind !== 'done') {
      view.restore();
    }
    view.show(outcome.message ?? '');
    return outcome;
  }

  async #execute(command: SettingsCommand): Promise<CommandOutcome> {
    try {
      return await command.execute();
    } catch (error) {
      return { kind: 'failed', message: error instanceof Error && error.message !== '' ? error.message : ACTION_FAILED_TEXT };
    }
  }

  async #undo(command: SettingsCommand): Promise<void> {
    try {
      await command.undo();
    } catch (error) {
      this.#logger.warn(`Cannot undo ${command.id}`, error);
    }
  }
}
