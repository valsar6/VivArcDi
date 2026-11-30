import { systemTimers } from '../../../core/support/Timers.js';
import type { Timers } from '../../../core/support/Timers.js';

export const POPUP_WAIT_MS = 5000;

export class PopupGiveUp {
  #timers: Timers;
  #handle: unknown = null;

  /**
   * The wait for a popup that may never appear: runs once when the native popup is still missing after
   * `POPUP_WAIT_MS`.
   *
   * @param onExpire What to do when the wait is over.
   * @param timers The timers; the real ones by default.
   */
  constructor(
    private readonly onExpire: () => void,
    timers: Timers = systemTimers,
  ) {
    this.#timers = timers;
  }

  /**
   * Starts the wait; a wait already running is replaced.
   */
  public start(): void {
    this.cancel();
    this.#handle = this.#timers.set(() => {
      this.#handle = null;
      this.onExpire();
    }, POPUP_WAIT_MS);
  }

  /**
   * Stops the wait, when one is running.
   */
  public cancel(): void {
    if (this.#handle !== null) {
      this.#timers.clear(this.#handle);
      this.#handle = null;
    }
  }
}
