class WindowKind {
  #runtime;
  #logger;
  #answer = null;
  /**
   * Tells once whether the window is private.
   *
   * @param runtime The runtime API that knows the kind of window.
   * @param logger Receives the warning when the kind cannot be read.
   */
  constructor(runtime, logger) {
    this.#runtime = runtime;
    this.#logger = logger;
  }
  /**
   * @returns True in a private window; false in a normal one and when the kind cannot be read.
   */
  isPrivate() {
    this.#answer ??= this.#ask();
    return this.#answer;
  }
  async #ask() {
    try {
      return await this.#runtime.isPrivateWindow();
    } catch (error) {
      this.#logger.warn("Cannot tell if this is a private window, treating it as a normal window", error);
      return false;
    }
  }
}
export {
  WindowKind
};
