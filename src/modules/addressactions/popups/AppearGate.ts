import { isAppearing } from '../PopupAppearing.js';
import type { SubtreeWatcher } from '../../../core/dom/KeptElement.js';
import { systemTimers } from '../../../core/support/Timers.js';
import type { Timers } from '../../../core/support/Timers.js';

export const APPEAR_LIMIT_MS = 750;

export class AppearGate {
  #stop: (() => void) | null = null;
  #handle: unknown = null;
  #foundAt = 0;

  /**
   * Holds one closing while a native popup is still appearing, and hands it back once, when the appearing
   * ends or the limit has passed.
   *
   * @param watch Reports the changes of the popup's classes.
   * @param timers The timers; the real ones by default.
   * @param now The clock, in ms; the real one by default.
   */
  constructor(
    private readonly watch: SubtreeWatcher,
    private readonly timers: Timers = systemTimers,
    private readonly now: () => number = Date.now,
  ) {}

  /**
   * Notes the moment the window found the native popup, from which the limit runs.
   */
  public found(): void {
    this.#foundAt = this.now();
  }

  /**
   * @returns Whether a closing is held.
   */
  public get holding(): boolean {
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
  public request(popup: Node & Element, release: () => void): boolean {
    if (this.holding) return true;
    if (!isAppearing(popup)) return false;
    const finish = (): void => {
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
  public cancel(): void {
    this.#stop?.();
    this.#stop = null;
    if (this.#handle !== null) {
      this.timers.clear(this.#handle);
      this.#handle = null;
    }
  }
}
