const ACTION_FAILED_TEXT = "The action could not be done.";
class CommandRunner {
  #logger;
  /** @param logger Receives the warning when an undo fails. */
  constructor(logger) {
    this.#logger = logger.child("CommandRunner");
  }
  /**
   * Runs a command unless it is unavailable, undoes it after a failure, puts the widget back when
   * nothing was kept, and shows the outcome's message once.
   *
   * @param command The action.
   * @param view Where to restore the widget and show the message.
   * @returns The outcome; never rejects.
   */
  async run(command, view) {
    const reason = command.unavailableReason();
    const outcome = reason === null ? await this.#execute(command) : { kind: "refused", message: reason };
    if (outcome.kind === "failed") {
      await this.#undo(command);
    }
    if (outcome.kind !== "done") {
      view.restore();
    }
    view.show(outcome.message ?? "");
    return outcome;
  }
  async #execute(command) {
    try {
      return await command.execute();
    } catch (error) {
      return { kind: "failed", message: error instanceof Error && error.message !== "" ? error.message : ACTION_FAILED_TEXT };
    }
  }
  async #undo(command) {
    try {
      await command.undo();
    } catch (error) {
      this.#logger.warn(`Cannot undo ${command.id}`, error);
    }
  }
}
export {
  ACTION_FAILED_TEXT,
  CommandRunner
};
