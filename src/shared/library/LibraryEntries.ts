export const MENU_ITEM_ATTRIBUTE = 'data-vivarcdi-menu-item';

export interface LibraryEntry {
  readonly id: 'archive' | 'settings';
  render(close: () => void): HTMLElement;
  owns?(target: EventTarget | null): boolean;
  release?(): void;
}

export class LibraryEntries {
  static #instances = new WeakMap<object, LibraryEntries>();

  #entries = new Map<LibraryEntry['id'], LibraryEntry>();
  #hostedListeners = new Set<(hosted: boolean) => void>();
  #hosted = false;

  /**
   * The items that the modules offer to the Library menu, so that no module calls another. The
   * modules ask the same scope, usually the browser window document, for the same entries.
   *
   * @param scope Usually the browser window document.
   * @returns The entries shared by every module of that scope.
   */
  public static of(scope: object): LibraryEntries {
    const existing = LibraryEntries.#instances.get(scope);
    if (existing !== undefined) {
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
  public add(entry: LibraryEntry): () => void {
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
  public get(id: LibraryEntry['id']): LibraryEntry | undefined {
    return this.#entries.get(id);
  }

  /**
   * @param target A node that took a press or a key.
   * @returns Whether an entry claims it although it is outside the menu.
   */
  public owns(target: EventTarget | null): boolean {
    return [...this.#entries.values()].some((entry) => entry.owns?.(target) === true);
  }

  /**
   * Says whether the Library holds the bottom slot of the tab bar: when it does, the module that
   * draws an item of its own there keeps it away.
   *
   * @param hosted Whether the Library button took the slot.
   */
  public setHosted(hosted: boolean): void {
    this.#hosted = hosted;
    [...this.#hostedListeners].forEach((listener) => listener(hosted));
  }

  /**
   * @param listener Called with the current value at once, then at every change.
   * @returns A function that removes the listener.
   */
  public onHosted(listener: (hosted: boolean) => void): () => void {
    this.#hostedListeners.add(listener);
    listener(this.#hosted);
    return () => this.#hostedListeners.delete(listener);
  }
}
