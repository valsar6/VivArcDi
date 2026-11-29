import type { CommandOutcome } from './CommandOutcome.js';

/** One user action of the settings page, as an object the runner can refuse, run, undo and report. */
export interface SettingsCommand {
  readonly id: string;

  /** @returns Why the command cannot run now, or null when it can. */
  unavailableReason(): string | null;

  /** @returns The outcome of the action; may reject, the runner turns that into `failed`. */
  execute(): Promise<CommandOutcome>;

  /** Puts back what a failed `execute` may have changed. */
  undo(): Promise<void>;
}
