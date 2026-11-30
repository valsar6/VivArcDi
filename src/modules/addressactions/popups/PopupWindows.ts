import type { PopupWindow } from './PopupWindow.js';

export class PopupWindows {
  #current: PopupWindow | null = null;

  /**
   * Makes a window the only open one: the window that was open before is closed first.
   *
   * @param window The window that opens.
   */
  public claim(window: PopupWindow): void {
    const previous = this.#current;
    if (previous !== null && previous !== window) {
      previous.close();
    }
    this.#current = window;
  }

  /**
   * Forgets a window that closed. Another window that holds the place is left alone.
   *
   * @param window The window that closed.
   */
  public free(window: PopupWindow): void {
    if (this.#current === window) {
      this.#current = null;
    }
  }
}
