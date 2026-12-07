import { systemTimers } from '../../../core/support/Timers.js';
import type { Timers } from '../../../core/support/Timers.js';

const RELEASES = ['pointerup', 'pointercancel'];

const INTERRUPTIONS = ['keydown', 'pointerdown'];

export class PopupAnchorPress {
  #pending = false;
  #handle: unknown = null;

  /**
   * A press on the button of a window, kept until its click or the end of the gesture: Vivaldi can remove
   * the popup between the two, and that click must not open the window again.
   *
   * @param document The document whose trusted events end the gesture.
   * @param timers The timers; the real ones by default.
   */
  constructor(
    private readonly document: Document,
    private readonly timers: Timers = systemTimers,
  ) {}

  /**
   * Remembers a trusted press on the button; one still pending is replaced.
   */
  public remember(): void {
    this.consume();
    this.#pending = true;
    RELEASES.forEach((type) => this.document.addEventListener(type, this.#onRelease, true));
    INTERRUPTIONS.forEach((type) => this.document.addEventListener(type, this.#onInterruption, true));
  }

  /**
   * Forgets the press and removes its listeners.
   *
   * @returns Whether a press was pending.
   */
  public consume(): boolean {
    const pending = this.#pending;
    this.#pending = false;
    this.#cancel();
    RELEASES.forEach((type) => this.document.removeEventListener(type, this.#onRelease, true));
    INTERRUPTIONS.forEach((type) => this.document.removeEventListener(type, this.#onInterruption, true));
    return pending;
  }

  readonly #onRelease = (event: Event): void => {
    if (!event.isTrusted) return;
    this.#cancel();
    this.#handle = this.timers.set(() => this.consume(), 0);
  };

  readonly #onInterruption = (event: Event): void => {
    if (event.isTrusted) this.consume();
  };

  #cancel(): void {
    if (this.#handle !== null) {
      this.timers.clear(this.#handle);
      this.#handle = null;
    }
  }
}
