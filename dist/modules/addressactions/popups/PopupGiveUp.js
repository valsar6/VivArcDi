import { systemTimers } from "../../../core/support/Timers.js";
const POPUP_WAIT_MS = 5e3;
class PopupGiveUp {
  /**
   * The wait for a popup that may never appear: runs once when the native popup is still missing after
   * `POPUP_WAIT_MS`.
   *
   * @param onExpire What to do when the wait is over.
   * @param timers The timers; the real ones by default.
   */
  constructor(onExpire, timers = systemTimers) {
    this.onExpire = onExpire;
    this.#timers = timers;
  }
  onExpire;
  #timers;
  #handle = null;
  /**
   * Starts the wait; a wait already running is replaced.
   */
  start() {
    this.cancel();
    this.#handle = this.#timers.set(() => {
      this.#handle = null;
      this.onExpire();
    }, POPUP_WAIT_MS);
  }
  /**
   * Stops the wait, when one is running.
   */
  cancel() {
    if (this.#handle !== null) {
      this.#timers.clear(this.#handle);
      this.#handle = null;
    }
  }
}
export {
  POPUP_WAIT_MS,
  PopupGiveUp
};
