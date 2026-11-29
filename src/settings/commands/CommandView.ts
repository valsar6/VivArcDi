/** Where the runner reports: a message line and the widget to put back. */
export interface CommandView {
  /** @param message The text to show; empty to clear it. */
  show(message: string): void;

  /** Puts the widget back to what it showed before the action. */
  restore(): void;
}
