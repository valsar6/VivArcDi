import { isLeaving } from "../PopupLeaving.js";
class PopupClosing {
  /**
   * The closing of a popup window: sent at once, or held by the gate while the native popup appears.
   *
   * @param gate Holds a closing while the popup appears.
   * @param window What the closing needs of its window.
   */
  constructor(gate, window) {
    this.gate = gate;
    this.window = window;
  }
  gate;
  window;
  #closing = false;
  /**
   * Closes the window, or holds the closing until the popup has appeared.
   */
  close() {
    if (!this.window.isOpen() || this.#closing) return;
    const popup = this.window.popup();
    if (popup === null || !this.gate.request(popup, () => this.window.guard(() => this.#send(popup)))) {
      this.now();
    }
  }
  /**
   * Closes the window at once. A popup that Vivaldi is already closing, or has removed, is only released: the
   * native button toggles, so one more press would open it again.
   */
  now() {
    if (!this.window.isOpen() || this.#closing) return;
    this.gate.cancel();
    if (!this.#hasLeft()) {
      this.#closing = true;
      this.window.guard(() => this.window.dismiss());
      this.#closing = false;
    }
    this.window.release();
  }
  #send(popup) {
    if (this.window.popup() === popup) this.now();
  }
  #hasLeft() {
    const popup = this.window.popup();
    return popup !== null && (!popup.isConnected || isLeaving(popup));
  }
}
export {
  PopupClosing
};
