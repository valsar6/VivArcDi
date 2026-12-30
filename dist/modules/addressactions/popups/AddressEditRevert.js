class AddressEditRevert {
  #document;
  #input;
  #edited = false;
  #next = null;
  /**
   * Takes back the text typed in the native address field: Vivaldi keeps it after the field loses the focus,
   * and its site info button then searches for it instead of opening the popup.
   *
   * @param document The document that holds the field.
   * @param input The native input of the field.
   */
  constructor(document, input) {
    this.#document = document;
    this.#input = input;
  }
  start() {
    this.#input.addEventListener("input", this.#onInput);
  }
  stop() {
    this.#input.removeEventListener("input", this.#onInput);
  }
  /**
   * @param next What to do once the typed text is gone; it runs at once when nothing was typed.
   * @returns Whether it has to wait for {@link run}.
   */
  before(next) {
    if (this.#edited) {
      this.#next = next;
    } else {
      next();
    }
    return this.#edited;
  }
  /**
   * Sends Vivaldi the Escape that reverts the field, after it has closed its list.
   */
  run() {
    if (!this.#edited) {
      return;
    }
    this.#edited = false;
    queueMicrotask(() => {
      this.#revert();
      queueMicrotask(() => this.#next?.());
    });
  }
  #onInput = () => {
    this.#edited = true;
  };
  #revert() {
    const focused = this.#document.activeElement;
    this.#document.addEventListener("focusin", this.#hide, true);
    try {
      this.#input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true, cancelable: true }));
      this.#giveFocusBack(focused);
    } finally {
      this.#document.removeEventListener("focusin", this.#hide, true);
    }
  }
  #giveFocusBack(focused) {
    if (this.#document.activeElement === focused) {
      return;
    }
    if (focused === null || focused === this.#document.body) {
      this.#input.focus({ preventScroll: true });
      this.#input.blur();
    } else {
      focused.focus({ preventScroll: true });
    }
  }
  #hide = (event) => {
    event.stopImmediatePropagation();
  };
}
export {
  AddressEditRevert
};
