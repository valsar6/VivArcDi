import { systemTimers } from "../../../core/support/Timers.js";
const RELEASES = ["pointerup", "pointercancel"];
const INTERRUPTIONS = ["keydown", "pointerdown"];
class PopupAnchorPress {
  /**
   * A press on the button of a window, kept until its click or the end of the gesture: Vivaldi can remove
   * the popup between the two, and that click must not open the window again.
   *
   * @param document The document whose trusted events end the gesture.
   * @param timers The timers; the real ones by default.
   */
  constructor(document, timers = systemTimers) {
    this.document = document;
    this.timers = timers;
  }
  document;
  timers;
  #pending = false;
  #handle = null;
  /**
   * Remembers a trusted press on the button; one still pending is replaced.
   */
  remember() {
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
  consume() {
    const pending = this.#pending;
    this.#pending = false;
    this.#cancel();
    RELEASES.forEach((type) => this.document.removeEventListener(type, this.#onRelease, true));
    INTERRUPTIONS.forEach((type) => this.document.removeEventListener(type, this.#onInterruption, true));
    return pending;
  }
  #onRelease = (event) => {
    if (!event.isTrusted) return;
    this.#cancel();
    this.#handle = this.timers.set(() => this.consume(), 0);
  };
  #onInterruption = (event) => {
    if (event.isTrusted) this.consume();
  };
  #cancel() {
    if (this.#handle !== null) {
      this.timers.clear(this.#handle);
      this.#handle = null;
    }
  }
}
export {
  PopupAnchorPress
};
