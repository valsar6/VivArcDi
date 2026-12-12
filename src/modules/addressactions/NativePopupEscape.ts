import { systemTimers } from '../../core/support/Timers.js';
import type { Timers } from '../../core/support/Timers.js';
import { nativeClick } from './NativeClick.js';
import { isLeaving } from './PopupLeaving.js';

const ESCAPE = 'Escape';

export interface NativePopupEscapeOptions {
  document: Document;
  popup: string;
  button: string;
  timers?: Timers;
}

export class NativePopupEscape {
  #document: Document;
  #popup: string;
  #button: string;
  #timers: Timers;
  #handle: unknown = null;

  /**
   * Closes a native popup with Escape when Vivaldi leaves it open: after the key has been handled, a
   * press on the same native button that opened it closes the popup again.
   *
   * @param options The document, the selector of the popup, the selector of its native button and the timers.
   */
  constructor({ document, popup, button, timers = systemTimers }: NativePopupEscapeOptions) {
    this.#document = document;
    this.#popup = popup;
    this.#button = button;
    this.#timers = timers;
  }

  /**
   * Starts listening for Escape while a popup is open.
   */
  public start(): void {
    this.#document.addEventListener('keydown', this.#onKeydown, true);
  }

  /**
   * Stops listening and drops a close still waiting.
   */
  public stop(): void {
    this.#document.removeEventListener('keydown', this.#onKeydown, true);
    this.#cancel();
  }

  readonly #onKeydown = (event: Event): void => {
    if ((event as KeyboardEvent).key !== ESCAPE) return;
    if (!this.#isOpen() || this.#handle !== null) return;
    event.preventDefault();
    this.#handle = this.#timers.set(() => {
      this.#handle = null;
      this.#press();
    }, 0);
  };

  #press(): void {
    const popup = this.#document.querySelector<HTMLElement>(this.#popup);
    if (popup === null || isLeaving(popup)) return;
    const button = this.#document.querySelector<HTMLElement>(this.#button);
    if (button !== null) nativeClick(button);
  }

  #isOpen(): boolean {
    return this.#document.querySelector(this.#popup) !== null;
  }

  #cancel(): void {
    if (this.#handle !== null) {
      this.#timers.clear(this.#handle);
      this.#handle = null;
    }
  }
}
