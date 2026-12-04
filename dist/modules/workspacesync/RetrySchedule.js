const FIRST_DELAY_MS = 5e3;
const SECOND_DELAY_MS = 15e3;
const THIRD_DELAY_MS = 6e4;
const QUIET_RETRY_MS = 5e3;
const FAILED_DELAYS_MS = [FIRST_DELAY_MS, SECOND_DELAY_MS, THIRD_DELAY_MS];
class RetrySchedule {
  #position = 0;
  #spent = false;
  /**
   * @returns The delay before the next attempt, or null when every attempt has been used.
   */
  next() {
    const delay = FAILED_DELAYS_MS[this.#position];
    if (delay === void 0) {
      this.#spent = true;
      return null;
    }
    this.#position += 1;
    return delay;
  }
  /**
   * Starts the attempts again.
   */
  reset() {
    this.#position = 0;
    this.#spent = false;
  }
  /**
   * Whether every attempt has been used until a reset.
   */
  get spent() {
    return this.#spent;
  }
}
export {
  FAILED_DELAYS_MS,
  QUIET_RETRY_MS,
  RetrySchedule
};
