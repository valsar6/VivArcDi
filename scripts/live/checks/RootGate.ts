export type GiveUpCause = 'unmatched' | 'unattached' | 'none';

export type SkipCause = 'unmatched' | 'unattached';

export const ROOT_CHECK_NAME = 'extension popup opens';

export class PopupGaveUp extends Error {
  /**
   * Raised when our popup window gave up before a native popup appeared.
   *
   * @param reason What the page showed when the window gave up.
   */
  constructor(public readonly reason: GiveUpCause) {
    super(`the extension popup did not open: our popup window gave up (${reason})`);
  }
}

export class RootGate {
  #cause: SkipCause | null = null;

  /**
   * What the root check learned: only two causes skip the checks that depend on it. A timeout, a crash, the
   * exit of the browser, a missing fixture or no native popup at all skip nothing.
   *
   * @param error What the root check threw.
   */
  public record(error: unknown): void {
    this.#cause = error instanceof PopupGaveUp && error.reason !== 'none' ? error.reason : null;
  }

  /**
   * @returns The cause that skips the dependents, null when they run.
   */
  public get cause(): SkipCause | null {
    return this.#cause;
  }
}
