const COPIED_TEXT = "Copied";
const COPY_FAILED_TEXT = "Copy failed";
class CopyTextCommand {
  id = "copy-text";
  #copier;
  #text;
  #logger;
  /**
   * @param copier Puts the text on the clipboard.
   * @param text The text to copy.
   * @param logger Receives the warning when the copy is refused.
   */
  constructor(copier, text, logger) {
    this.#copier = copier;
    this.#text = text;
    this.#logger = logger.child("CopyTextCommand");
  }
  unavailableReason() {
    return null;
  }
  async execute() {
    try {
      await this.#copier.write(this.#text);
      return { kind: "done", message: COPIED_TEXT };
    } catch (error) {
      this.#logger.warn("Cannot copy the text", error);
      return { kind: "failed", message: COPY_FAILED_TEXT };
    }
  }
  async undo() {
    await Promise.resolve();
  }
}
export {
  COPIED_TEXT,
  COPY_FAILED_TEXT,
  CopyTextCommand
};
