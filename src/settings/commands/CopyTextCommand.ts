import type { Logger } from '../../core/support/Logger.js';
import type { CopyStrategy } from '../../shared/clipboard/TextCopier.js';
import type { CommandOutcome } from './CommandOutcome.js';
import type { SettingsCommand } from './SettingsCommand.js';

export const COPIED_TEXT = 'Copied';
export const COPY_FAILED_TEXT = 'Copy failed';

/** Puts a text on the clipboard. */
export class CopyTextCommand implements SettingsCommand {
  public readonly id = 'copy-text';

  readonly #copier: CopyStrategy;
  readonly #text: string;
  readonly #logger: Logger;

  /**
   * @param copier Puts the text on the clipboard.
   * @param text The text to copy.
   * @param logger Receives the warning when the copy is refused.
   */
  constructor(copier: CopyStrategy, text: string, logger: Logger) {
    this.#copier = copier;
    this.#text = text;
    this.#logger = logger.child('CopyTextCommand');
  }

  public unavailableReason(): string | null {
    return null;
  }

  public async execute(): Promise<CommandOutcome> {
    try {
      await this.#copier.write(this.#text);
      return { kind: 'done', message: COPIED_TEXT };
    } catch (error) {
      this.#logger.warn('Cannot copy the text', error);
      return { kind: 'failed', message: COPY_FAILED_TEXT };
    }
  }

  public async undo(): Promise<void> {
    await Promise.resolve();
  }
}
