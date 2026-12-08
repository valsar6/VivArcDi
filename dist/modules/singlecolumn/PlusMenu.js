import { BottomMenu } from "./BottomMenu.js";
import { PlusButton } from "./PlusButton.js";
const NEW_MENU_LABEL = "New";
const NEW_FOLDER_OFF_TEXT = "Bookmark folders are off";
const NEW_SPACE_FAILED_TEXT = "Could not open the new space form";
class PlusMenu {
  #deps;
  #menu;
  #plus;
  /**
   * The "+" menu of Vivaldi's `NewTab` button: New tab, New folder and New space, in that order. It
   * opens above the button, aligned with its end edge, and lets a plain activation of the button
   * open it while Vivaldi keeps its own button.
   *
   * @param dependencies Everything it collaborates with.
   */
  constructor(dependencies) {
    this.#deps = dependencies;
    this.#menu = new BottomMenu({
      document: dependencies.document,
      parent: dependencies.parent,
      kind: "new",
      label: NEW_MENU_LABEL,
      align: "end",
      ...dependencies.timers === void 0 ? {} : { timers: dependencies.timers }
    });
    this.#plus = new PlusButton({
      document: dependencies.document,
      selector: dependencies.selector,
      activate: (button) => this.toggle(button),
      gestures: dependencies.gestures
    });
  }
  /**
   * Starts taking the activation of Vivaldi's button.
   */
  start() {
    this.#plus.start();
  }
  /**
   * Stops taking the activation and closes the menu.
   */
  stop() {
    this.#plus.stop();
    this.#menu.close();
  }
  /**
   * Opens the menu above the button, or closes it when it is already open.
   *
   * @param anchor Vivaldi's `NewTab` button.
   */
  toggle(anchor) {
    if (this.#menu.isOpen) {
      this.#menu.close(true);
      return;
    }
    anchor.setAttribute("aria-haspopup", "menu");
    this.#menu.open(anchor, this.#rows());
  }
  #rows() {
    const folder = this.#deps.folders;
    return [
      { kind: "command", id: "new-tab", label: "New tab", run: () => void this.#plus.passThrough() },
      {
        kind: "command",
        id: "new-folder",
        label: "New folder",
        run: () => folder.requestNewFolder(),
        ...folder.listening ? {} : { disabledReason: NEW_FOLDER_OFF_TEXT }
      },
      { kind: "command", id: "new-space", label: "New space", run: () => void this.#openForm() }
    ];
  }
  async #openForm() {
    const result = await this.#deps.creator.openForm();
    if (result !== "done") {
      this.#deps.notices.show(NEW_SPACE_FAILED_TEXT, "error");
    }
  }
}
export {
  NEW_FOLDER_OFF_TEXT,
  NEW_MENU_LABEL,
  NEW_SPACE_FAILED_TEXT,
  PlusMenu
};
