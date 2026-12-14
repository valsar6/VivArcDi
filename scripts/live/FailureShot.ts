export class FailureShot {
  #shot: Buffer | null = null;

  /**
   * Takes a screenshot on the first failed driver call of a check, before the scenario cleans up; a later
   * failure keeps the first one.
   *
   * @param capture Takes the screenshot now.
   */
  public async capture(capture: () => Promise<Buffer>): Promise<void> {
    if (this.#shot === null) {
      this.#shot = await capture().catch(() => null);
    }
  }

  /**
   * Runs a driver call and screenshots its failure before the error reaches the scenario's cleanup.
   *
   * @param call The call.
   * @param capture Takes the screenshot now.
   * @returns What the call returned.
   */
  public async onFailure<T>(call: Promise<T>, capture: () => Promise<Buffer>): Promise<T> {
    try {
      return await call;
    } catch (error) {
      await this.capture(capture);
      throw error;
    }
  }

  /**
   * Screenshots a timed out wait and returns the error to throw for it.
   *
   * @param message The error message.
   * @param capture Takes the screenshot now.
   * @returns The error.
   */
  public async timeout(message: string, capture: () => Promise<Buffer>): Promise<Error> {
    await this.capture(capture);
    return new Error(message);
  }

  /**
   * @returns The screenshot taken on the first failure of the check and forgets it; null when none failed.
   */
  public take(): Buffer | null {
    const shot = this.#shot;
    this.#shot = null;
    return shot;
  }
}
