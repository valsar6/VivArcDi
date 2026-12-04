const FIRST_DELAY_MS = 5_000;
const SECOND_DELAY_MS = 15_000;
const THIRD_DELAY_MS = 60_000;

export const QUIET_RETRY_MS = 5_000;

export const FAILED_DELAYS_MS: readonly number[] = [FIRST_DELAY_MS, SECOND_DELAY_MS, THIRD_DELAY_MS];

export class RetrySchedule {
  #position = 0;
  #spent = false;

  /**
   * @returns The delay before the next attempt, or null when every attempt has been used.
   */
  public next(): number | null {
    const delay = FAILED_DELAYS_MS[this.#position];
    if (delay === undefined) {
      this.#spent = true;
      return null;
    }
    this.#position += 1;
    return delay;
  }

  /**
   * Starts the attempts again.
   */
  public reset(): void {
    this.#position = 0;
    this.#spent = false;
  }

  /**
   * Whether every attempt has been used until a reset.
   */
  public get spent(): boolean {
    return this.#spent;
  }
}
