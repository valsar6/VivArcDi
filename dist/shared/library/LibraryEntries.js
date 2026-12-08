const MENU_ITEM_ATTRIBUTE = "data-vivarcdi-menu-item";
class LibraryEntries {
  static #instances = /* @__PURE__ */ new WeakMap();
  #entries = /* @__PURE__ */ new Map();
  #hostedListeners = /* @__PURE__ */ new Set();
  #hosted = false;
  /**
   * The items that the modules offer to the Library menu, so that no module calls another. The
   * modules ask the same scope, usually the browser window document, for the same entries.
   *
   * @param scope Usually the browser window document.
   * @returns The entries shared by every module of that scope.
   */
  static of(scope) {
    const existing = LibraryEntries.#instances.get(scope);
    if (existing !== void 0) {
      return existing;
    }
    const created = new LibraryEntries();
    LibraryEntries.#instances.set(scope, created);
    return created;
  }
  /**
   * @param entry What the menu draws for it, by id.
   * @returns A function that removes the entry.
   */
  add(entry) {
    this.#entries.set(entry.id, entry);
    return () => {
      if (this.#entries.get(entry.id) === entry) {
        this.#entries.delete(entry.id);
      }
    };
  }
  /**
   * @param id The id of the entry.
   * @returns The entry a module added, or undefined when its module is off.
   */
  get(id) {
    return this.#entries.get(id);
  }
  /**
   * @param target A node that took a press or a key.
   * @returns Whether an entry claims it although it is outside the menu.
   */
  owns(target) {
    return [...this.#entries.values()].some((entry) => entry.owns?.(target) === true);
  }
  /**
   * Says whether the Library holds the bottom slot of the tab bar: when it does, the module that
   * draws an item of its own there keeps it away.
   *
   * @param hosted Whether the Library button took the slot.
   */
  setHosted(hosted) {
    this.#hosted = hosted;
    [...this.#hostedListeners].forEach((listener) => listener(hosted));
  }
  /**
   * @param listener Called with the current value at once, then at every change.
   * @returns A function that removes the listener.
   */
  onHosted(listener) {
    this.#hostedListeners.add(listener);
    listener(this.#hosted);
    return () => this.#hostedListeners.delete(listener);
  }
}
export {
  LibraryEntries,
  MENU_ITEM_ATTRIBUTE
};
