export class AddressEditRevert {
  readonly #document: Document;
  readonly #input: HTMLInputElement;
  #edited = false;
  #next: (() => void) | null = null;

  /**
   * Takes back the text typed in the native address field: Vivaldi keeps it after the field loses the focus,
   * and its site info button then searches for it instead of opening the popup.
   *
   * @param document The document that holds the field.
   * @param input The native input of the field.
   */
  constructor(document: Document, input: HTMLInputElement) {
    this.#document = document;
    this.#input = input;
  }

  public start(): void {
    this.#input.addEventListener('input', this.#onInput);
  }

  public stop(): void {
    this.#input.removeEventListener('input', this.#onInput);
  }

  /**
   * @param next What to do once the typed text is gone; it runs at once when nothing was typed.
   * @returns Whether it has to wait for {@link run}.
   */
  public before(next: () => void): boolean {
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
  public run(): void {
    if (!this.#edited) {
      return;
    }
    this.#edited = false;
    queueMicrotask(() => {
      this.#revert();
      queueMicrotask(() => this.#next?.());
    });
  }

  readonly #onInput = (): void => {
    this.#edited = true;
  };

  #revert(): void {
    const focused = this.#document.activeElement;
    this.#document.addEventListener('focusin', this.#hide, true);
    try {
      this.#input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }));
      this.#giveFocusBack(focused);
    } finally {
      this.#document.removeEventListener('focusin', this.#hide, true);
    }
  }

  #giveFocusBack(focused: Element | null): void {
    if (this.#document.activeElement === focused) {
      return;
    }
    if (focused === null || focused === this.#document.body) {
      this.#input.focus({ preventScroll: true });
      this.#input.blur();
    } else {
      (focused as HTMLElement).focus({ preventScroll: true });
    }
  }

  readonly #hide = (event: Event): void => {
    event.stopImmediatePropagation();
  };
}
