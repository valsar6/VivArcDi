import { systemTimers } from "../../../core/support/Timers.js";
class PopupPageFocus {
  /**
   * Watches the window losing the focus to a page webview: after each `blur` one deferred task reads
   * `document.activeElement` and, when it is a `WEBVIEW` that `owns` does not claim, calls `onPage`.
   *
   * @param document The document whose window blurs.
   * @param owns Whether an element belongs to the popup or its anchor.
   * @param onPage What to do when the page took the focus.
   * @param timers The timers; the real ones by default.
   */
  constructor(document, owns, onPage, timers = systemTimers) {
    this.document = document;
    this.owns = owns;
    this.onPage = onPage;
    this.timers = timers;
  }
  document;
  owns;
  onPage;
  timers;
  #handle = null;
  /**
   * Starts listening.
   *
   * @returns The function that stops it and drops a check still waiting.
   */
  start() {
    const view = this.document.defaultView;
    view?.addEventListener("blur", this.#onBlur);
    return () => {
      view?.removeEventListener("blur", this.#onBlur);
      this.#cancel();
    };
  }
  #onBlur = () => {
    this.#cancel();
    this.#handle = this.timers.set(() => {
      this.#handle = null;
      const focused = this.document.activeElement;
      if (focused?.tagName === "WEBVIEW" && !this.owns(focused)) {
        this.onPage();
      }
    }, 0);
  };
  #cancel() {
    if (this.#handle !== null) {
      this.timers.clear(this.#handle);
      this.#handle = null;
    }
  }
}
export {
  PopupPageFocus
};
