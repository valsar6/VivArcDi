class HashAddress {
  #window;
  /** @param window The window of the page. */
  constructor(window) {
    this.#window = window;
  }
  /** @returns The id after `#`, or an empty text. */
  read() {
    return this.#window.location.hash.slice(1);
  }
  /** @param id The id to put after `#`. */
  replace(id) {
    this.#window.history.replaceState(null, "", `#${id}`);
  }
  /** @param listener Called when the user changes the address; `replace` does not call it. */
  onChange(listener) {
    this.#window.addEventListener("hashchange", listener);
  }
}
export {
  HashAddress
};
