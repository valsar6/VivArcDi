import { systemTimers } from "../../../core/support/Timers.js";
const IGNORE_FOCUS_MS = 300;
const PRESS_ENDS = ["mousedown", "pointerup", "pointercancel"];
class AddressEditTrigger {
  /**
   * @param dependencies The document, the field, the window state, how to open it, the controls to ignore and
   * the timers that clear an ignored press.
   */
  constructor(dependencies) {
    this.dependencies = dependencies;
    this.#timers = dependencies.timers ?? systemTimers;
  }
  dependencies;
  #timers;
  #ignored = false;
  #handle = null;
  #started = false;
  /**
   * Listens on the document for the activation press and for the focus shortcut.
   */
  start() {
    if (this.#started) {
      return;
    }
    this.#started = true;
    this.dependencies.document.addEventListener("pointerdown", this.#onPointerDown, true);
    this.dependencies.document.addEventListener("click", this.#onPress, true);
    this.dependencies.document.addEventListener("focusin", this.#onFocus);
  }
  /**
   * Removes every listener and drops an ignored press still waiting.
   */
  stop() {
    if (!this.#started) {
      return;
    }
    this.#started = false;
    this.dependencies.document.removeEventListener("pointerdown", this.#onPointerDown, true);
    this.dependencies.document.removeEventListener("click", this.#onPress, true);
    this.dependencies.document.removeEventListener("focusin", this.#onFocus);
    this.#endPress();
    this.#clearMark();
  }
  #onPointerDown = (event) => {
    const wasOpen = this.dependencies.isOpen();
    this.#onPress(event);
    if (!wasOpen && this.dependencies.isOpen()) {
      PRESS_ENDS.forEach((type) => this.dependencies.document.addEventListener(type, this.#onOpeningPress, true));
    }
  };
  #onOpeningPress = (event) => {
    this.#endPress();
    const field = this.dependencies.field();
    if (event.type === "mousedown" && field !== null && this.#inside(field, event.target)) {
      event.preventDefault();
    }
  };
  #endPress() {
    PRESS_ENDS.forEach((type) => this.dependencies.document.removeEventListener(type, this.#onOpeningPress, true));
  }
  #onPress = (event) => {
    if (!event.isTrusted) {
      return;
    }
    const field = this.dependencies.field();
    if (field === null || !this.#inside(field, event.target)) {
      return;
    }
    if (this.#isIgnored(event.target)) {
      this.#markIgnored();
      return;
    }
    this.#clearMark();
    this.dependencies.open(field);
  };
  #onFocus = (event) => {
    if (this.dependencies.isOpen()) {
      return;
    }
    const field = this.dependencies.field();
    if (field === null || !this.#inside(field, event.target)) {
      return;
    }
    if (this.#ignored || this.#isIgnored(event.target)) {
      return;
    }
    this.#clearMark();
    this.dependencies.open(field);
  };
  #inside(field, target) {
    return target !== null && field.contains(target);
  }
  #isIgnored(target) {
    const selector = this.dependencies.ignore();
    if (selector === null || target === null) {
      return false;
    }
    const element = target;
    return typeof element.closest === "function" && element.closest(selector) !== null;
  }
  #markIgnored() {
    this.#cancel();
    this.#ignored = true;
    this.#handle = this.#timers.set(() => {
      this.#clearMark();
    }, IGNORE_FOCUS_MS);
  }
  #clearMark() {
    this.#cancel();
    this.#ignored = false;
  }
  #cancel() {
    if (this.#handle !== null) {
      this.#timers.clear(this.#handle);
      this.#handle = null;
    }
  }
}
export {
  AddressEditTrigger,
  IGNORE_FOCUS_MS
};
