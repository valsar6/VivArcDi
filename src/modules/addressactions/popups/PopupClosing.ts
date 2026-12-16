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
    if (popup === null) {
      this.gate.wait(() => this.window.release());
    } else if (!this.#hold(popup)) {
      this.now();
    }
  }

  /**
   * Called when the window has found its native popup: a closing asked before is held while the popup
   * appears and sent once at the end, or sent at once when the popup has already appeared.
   *
   * @param popup The native popup that was found.
   */
  public found(popup: HTMLElement): void {
    if (!this.gate.holding) return;
    this.gate.cancel();
    if (!this.#hold(popup)) this.#send(popup);
  }

  /**
   * Closes the window at once, whatever the popup is doing.
   */
  public now(): void {
    if (!this.window.isOpen() || this.#closing) return;
    this.gate.cancel();
    this.#closing = true;
    this.window.guard(() => this.window.dismiss());
    this.#closing = false;
    this.window.release();
  }

  #hold(popup: HTMLElement): boolean {
    return this.gate.request(popup, () => this.window.guard(() => this.#send(popup)));
  }

  #send(popup: HTMLElement): void {
    if (this.window.popup() !== popup) return;
    if (!popup.isConnected || isLeaving(popup)) {
      this.window.release();
    } else {
      this.now();
    }
  }
}
