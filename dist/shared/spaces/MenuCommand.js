const LISTED_TIMEOUT_MS = 3e3;
class MenuCommand {
  parts;
  #busy = false;
  /**
   * Base of the commands that drive Vivaldi's workspace menu. They run one at a time, only at a
   * quiet moment, close the menu after each run unless the command keeps it open and, after a
   * failed step, warn once and stay ready for another try.
   *
   * @param parts Everything the command collaborates with.
   */
  constructor(parts) {
    this.parts = parts;
  }
  async attempt(job, what, keepOpen = false) {
    if (this.#busy || !this.parts.quiet.now) {
      return "deferred";
    }
    this.#busy = true;
    try {
      await job();
      if (!keepOpen) {
        await this.parts.menu.close();
      }
      return "done";
    } catch (error) {
      this.parts.warnings.failed(what, error);
      await this.parts.menu.close();
      return "failed";
    } finally {
      this.#busy = false;
    }
  }
  async listed(name) {
    const { names, poll } = this.parts;
    const found = await poll.until(async () => {
      await names.refresh();
      return names.names.includes(name) ? true : null;
    }, LISTED_TIMEOUT_MS);
    if (found === null) {
      throw new Error(`Vivaldi did not list ${name}`);
    }
  }
}
export {
  LISTED_TIMEOUT_MS,
  MenuCommand
};
