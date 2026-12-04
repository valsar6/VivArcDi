import type { Logger } from '../../core/support/Logger.js';

export class MenuWarnings {
  #logger: Logger;
  #failed = false;
  #stuck = false;

  /**
   * Writes each problem of the workspace menu to the console once per session.
   *
   * @param logger Where the warnings go.
   */
  constructor(logger: Logger) {
    this.#logger = logger;
  }

  /**
   * @param what The step that failed, such as `creating "Work"`.
   * @param error What the step threw.
   */
  public failed(what: string, error: unknown): void {
    if (this.#failed) {
      return;
    }
    this.#failed = true;
    this.#logger.warn(`${what} through Vivaldi's workspace menu failed: it will be tried again later`, error);
  }

  /**
   * Warns that the workspace popup stayed open after Escape and the workspace button.
   */
  public stuck(): void {
    if (this.#stuck) {
      return;
    }
    this.#stuck = true;
    this.#logger.warn('the workspace menu stayed open after Escape and the workspace button: close it by hand');
  }
}
