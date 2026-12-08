import { BottomMenu } from "./BottomMenu.js";
import { LIBRARY_LABEL } from "./LibraryButton.js";
const ORDER = ["archive", "settings"];
class LibraryMenu {
  #deps;
  #menu;
  #unfollow;
  /**
   * The Library menu: the items that the modules offer, the panels of the panel bar between them,
   * and the marks of the panels that are open.
   *
   * @param dependencies Everything it collaborates with.
   */
  constructor(dependencies) {
    this.#deps = dependencies;
    this.#menu = new BottomMenu({
      document: dependencies.document,
      parent: dependencies.parent,
      kind: "library",
      label: LIBRARY_LABEL,
      align: "start",
      owns: (target) => dependencies.entries.owns(target),
      onClose: () => this.#release(),
      ...dependencies.timers === void 0 ? {} : { timers: dependencies.timers }
    });
    this.#unfollow = dependencies.entries.onHosted(() => this.#menu.close());
  }
  /**
   * @returns Whether the menu is on screen.
   */
  get isOpen() {
    return this.#menu.isOpen;
  }
  /**
   * Opens the menu above the button, or closes it when it is already open.
   *
   * @param anchor The Library button.
   */
  toggle(anchor) {
    if (this.#menu.isOpen) {
      this.#menu.close(true);
      return;
    }
    this.#menu.open(anchor, this.#rows());
  }
  /**
   * Closes the menu and stops following the entries.
   */
  stop() {
    this.#unfollow();
    this.#menu.close();
  }
  #rows() {
    const close = () => this.#menu.close(true);
    return [...this.#row("archive", close), ...this.#deps.panels.rows(), ...this.#row("settings", close)];
  }
  #row(id, close) {
    const entry = this.#deps.entries.get(id);
    return entry === void 0 ? [] : [{ kind: "entry", element: entry.render(close) }];
  }
  #release() {
    ORDER.forEach((id) => this.#deps.entries.get(id)?.release?.());
  }
}
export {
  LibraryMenu
};
