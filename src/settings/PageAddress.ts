/** The section named in the address of the page. */
export interface PageAddress {
  /** @returns The id after `#`, or an empty text. */
  read(): string;
  /** Names a section without a new entry in the history. */
  replace(id: string): void;
  onChange(listener: () => void): void;
}

export class HashAddress implements PageAddress {
  readonly #window: Window;

  /** @param window The window of the page. */
  constructor(window: Window) {
    this.#window = window;
  }

  /** @returns The id after `#`, or an empty text. */
  public read(): string {
    return this.#window.location.hash.slice(1);
  }

  /** @param id The id to put after `#`. */
  public replace(id: string): void {
    this.#window.history.replaceState(null, '', `#${id}`);
  }

  /** @param listener Called when the user changes the address; `replace` does not call it. */
  public onChange(listener: () => void): void {
    this.#window.addEventListener('hashchange', listener);
  }
}
