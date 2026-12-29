import { systemTimers } from '../../core/support/Timers.js';
import type { Timers } from '../../core/support/Timers.js';
import { isAppearing } from './PopupAppearing.js';
import { nativeClick } from './NativeClick.js';
import { isLeaving } from './PopupLeaving.js';

const ESCAPE = 'Escape';
const APPEAR_RETRY_MS = 50;
const APPEAR_WAIT_MS = 750;

export interface PopupCloser {
  close(): void;
}

export interface NativePopupEscapeOptions {
  document: Document;
  popup: string;
  button: string;
  timers?: Timers;
  owned?: (popup: HTMLElement) => PopupCloser | null;
}

export class NativePopupEscape {
  #document: Document;
  #popup: string;
  #button: string;
  #timers: Timers;
  #owned: (popup: HTMLElement) => PopupCloser | null;
  #closer: PopupCloser | null = null;
  #handle: unknown = null;
  #waited = 0;

  /**
   * Closes a native popup with Escape when Vivaldi leaves it open: after the key has been handled, a
   * press on the same native button that opened it closes the popup again. A button press while the popup
   * is still appearing is ignored by Vivaldi, so it waits for the appearing to end. A popup that a popup
   * window owns is closed through the close() of that window instead, so the native button is pressed once.
   *
   * @param options The document, the selector of the popup, the selector of its native button, the timers and
   * the lookup of the popup window that owns the popup, read when the key arrives.
   */
  constructor({ document, popup, button, timers = systemTimers, owned = (): null => null }: NativePopupEscapeOptions) {
    this.#document = document;
    this.#popup = popup;
    this.#button = button;
    this.#timers = timers;
    this.#owned = owned;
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
    const popup = this.#document.querySelector<HTMLElement>(this.#popup);
    if (popup === null || this.#handle !== null) return;
    event.preventDefault();
    this.#closer = this.#owned(popup);
    this.#waited = 0;
    this.#handle = this.#timers.set(() => {
      this.#handle = null;
      this.#press();
    }, 0);
  };

  #press(): void {
    const popup = this.#document.querySelector<HTMLElement>(this.#popup);
    if (popup === null || isLeaving(popup)) {
      this.#closer = null;
      return;
    }
    const closer = this.#closer;
    if (closer !== null) {
      this.#closer = null;
      closer.close();
      return;
    }
    if (isAppearing(popup) && this.#waited < APPEAR_WAIT_MS) {
      this.#waited += APPEAR_RETRY_MS;
      this.#handle = this.#timers.set(() => {
        this.#handle = null;
        this.#press();
      }, APPEAR_RETRY_MS);
      return;
    }
    const button = this.#document.querySelector<HTMLElement>(this.#button);
    if (button !== null) nativeClick(button);
  }

  #cancel(): void {
    if (this.#handle !== null) {
      this.#timers.clear(this.#handle);
      this.#handle = null;
    }
    this.#closer = null;
    this.#waited = 0;
  }
}
