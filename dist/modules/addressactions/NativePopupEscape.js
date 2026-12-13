import { systemTimers } from "../../core/support/Timers.js";
import { nativeClick } from "./NativeClick.js";
import { isLeaving } from "./PopupLeaving.js";
const ESCAPE = "Escape";
class NativePopupEscape {
  #document;
  #popup;
  #button;
  #timers;
  #handle = null;
  /**
   * Closes a native popup with Escape when Vivaldi leaves it open: after the key has been handled, a
   * press on the same native button that opened it closes the popup again.
   *
   * @param options The document, the selector of the popup, the selector of its native button and the timers.
   */
  constructor({ document, popup, button, timers = systemTimers }) {
    this.#document = document;
    this.#popup = popup;
    this.#button = button;
    this.#timers = timers;
  }
  /**
   * Starts listening for Escape while a popup is open.
   */
  start() {
    this.#document.addEventListener("keydown", this.#onKeydown, true);
  }
  /**
   * Stops listening and drops a close still waiting.
   */
  stop() {
    this.#document.removeEventListener("keydown", this.#onKeydown, true);
    this.#cancel();
  }
  #onKeydown = (event) => {
    if (event.key !== ESCAPE) return;
    if (!this.#isOpen() || this.#handle !== null) return;
    event.preventDefault();
    this.#handle = this.#timers.set(() => {
      this.#handle = null;
      this.#press();
    }, 0);
  };
  #press() {
    const popup = this.#document.querySelector(this.#popup);
    if (popup === null || isLeaving(popup)) return;
    const button = this.#document.querySelector(this.#button);
    if (button !== null) nativeClick(button);
  }
  #isOpen() {
    return this.#document.querySelector(this.#popup) !== null;
  }
  #cancel() {
    if (this.#handle !== null) {
      this.#timers.clear(this.#handle);
      this.#handle = null;
    }
  }
}
export {
  NativePopupEscape
};
