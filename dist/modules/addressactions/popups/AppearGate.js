import { isAppearing } from "../PopupAppearing.js";
import { systemTimers } from "../../../core/support/Timers.js";
const APPEAR_LIMIT_MS = 750;
class AppearGate {
  /**
   * Holds one closing while a native popup is still appearing, and hands it back once, when the appearing
   * ends or the limit has passed.
   *
   * @param watch Reports the changes of the popup's classes.
   * @param timers The timers; the real ones by default.
   * @param now The clock, in ms; the real one by default.
   */
  constructor(watch, timers = systemTimers, now = Date.now) {
    this.watch = watch;
    this.timers = timers;
    this.now = now;
  }
  watch;
  timers;
  now;
  #stop = null;
  #handle = null;
  #foundAt = 0;
  /**
   * Notes the moment the window found the native popup, from which the limit runs.
   */
  found() {
    this.#foundAt = this.now();
  }
  /**
   * @returns Whether a closing is held.
   */
  get holding() {
    return this.#stop !== null;
  }
  /**
   * Holds a closing when the popup appears. A closing already held is kept as it is, so two closings give one
   * release.
   *
   * @param popup The native popup.
   * @param release What to do once, when the appearing is over or the limit has passed.
   * @returns Whether the closing is held; false when the popup does not appear and the closing may go on.
   */
  request(popup, release) {
    if (this.holding) return true;
    if (!isAppearing(popup)) return false;
    const finish = () => {
      this.cancel();
      release();
    };
    this.#stop = this.watch(popup, () => {
      if (!isAppearing(popup)) finish();
    });
    this.#handle = this.timers.set(finish, Math.max(0, APPEAR_LIMIT_MS - (this.now() - this.#foundAt)));
    return true;
  }
  /**
   * Forgets the held closing, when there is one.
   */
  cancel() {
    this.#stop?.();
    this.#stop = null;
    if (this.#handle !== null) {
      this.timers.clear(this.#handle);
      this.#handle = null;
    }
  }
}
export {
  APPEAR_LIMIT_MS,
  AppearGate
};
