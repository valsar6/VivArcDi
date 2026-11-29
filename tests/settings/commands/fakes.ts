import { Logger } from '../../../src/core/support/Logger.js';
import type { CommandOutcome } from '../../../src/settings/commands/CommandOutcome.js';
import type { CommandView } from '../../../src/settings/commands/CommandView.js';
import type { SettingsCommand } from '../../../src/settings/commands/SettingsCommand.js';
import { SilentSink } from '../../loader/fakes.js';

export class FakeCommand implements SettingsCommand {
  public readonly id = 'fake';
  public readonly calls: string[] = [];
  readonly #reason: string | null;
  readonly #result: CommandOutcome | Error;
  readonly #undoError: Error | null;

  constructor(result: CommandOutcome | Error, reason: string | null = null, undoError: Error | null = null) {
    this.#result = result;
    this.#reason = reason;
    this.#undoError = undoError;
  }

  public unavailableReason(): string | null {
    return this.#reason;
  }

  public execute(): Promise<CommandOutcome> {
    this.calls.push('execute');
    return this.#result instanceof Error ? Promise.reject(this.#result) : Promise.resolve(this.#result);
  }

  public undo(): Promise<void> {
    this.calls.push('undo');
    return this.#undoError === null ? Promise.resolve() : Promise.reject(this.#undoError);
  }
}

export class FakeView implements CommandView {
  public readonly shown: string[] = [];
  public restored = 0;

  public show(message: string): void {
    this.shown.push(message);
  }

  public restore(): void {
    this.restored += 1;
  }
}

export function quietLogger(): { logger: Logger; sink: SilentSink } {
  const sink = new SilentSink();
  return { logger: new Logger('test', sink), sink };
}
