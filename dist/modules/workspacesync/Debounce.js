import { systemTimers } from "../../core/support/Timers.js";
class Debounce {
  #run;
  #delayMs;
  #timers;
  #pending = null;
  /**
   * Turns a burst of requests into one run, a delay after the last request.
   *
   * @param run The job.
   * @param delayMs How long to wait after the last request, in milliseconds.
   * @param timers Timers, replaceable in tests.
   */
  constructor(run, delayMs, timers = systemTimers) {
    this.#run = run;
    this.#delayMs = delayMs;
    this.#timers = timers;
  }
  /**
   * Starts the delay again.
   *
   * @param delayMs How long to wait, in milliseconds; the constructor delay when omitted.
   */
  request(delayMs = this.#delayMs) {
    this.cancel();
    this.#pending = this.#timers.set(() => {
      this.#pending = null;
      this.#run();
    }, delayMs);
  }
  /**
   * Drops the run that is waiting, if any.
   */
  cancel() {
    if (this.#pending !== null) {
      this.#timers.clear(this.#pending);
      this.#pending = null;
    }
  }
}
export {
  Debounce
};
