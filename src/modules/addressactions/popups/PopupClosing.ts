import { isLeaving } from '../PopupLeaving.js';
import type { AppearGate } from './AppearGate.js';

export interface ClosingWindow {
  isOpen(): boolean;
  popup(): HTMLElement | null;
  dismiss(): void;
  release(): void;
  guard(run: () => void): void;
}

export class PopupClosing {
  #closing = false;

  /**
   * The closing of a popup window: sent at once, or held by the gate while the native popup appears.
   *
   * @param gate Holds a closing while the popup appears.
   * @param window What the closing needs of its window.
   */
  constructor(
    private readonly gate: AppearGate,
    private readonly window: ClosingWindow,
  ) {}

  /**
   * Closes the window, or holds the closing until the popup has appeared.
   */
  public close(): void {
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
  public now(): void {
    if (!this.window.isOpen() || this.#closing) return;
    this.gate.cancel();
    if (!this.#hasLeft()) {
      this.#closing = true;
      this.window.guard(() => this.window.dismiss());
      this.#closing = false;
    }
    this.window.release();
  }

  #send(popup: HTMLElement): void {
    if (this.window.popup() === popup) this.now();
  }

  #hasLeft(): boolean {
    const popup = this.window.popup();
    return popup !== null && (!popup.isConnected || isLeaving(popup));
  }
}
