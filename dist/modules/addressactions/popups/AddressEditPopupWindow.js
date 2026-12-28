import { AddressEditInfoButton } from "./AddressEditInfoButton.js";
import { AddressFieldPanel } from "./AddressFieldPanel.js";
import { PopupWindow } from "./PopupWindow.js";
const MISSING_INPUT = "the address field has no input to edit";
const MISSING_RESTING = "the address panel has no resting geometry";
class AddressEditPopupWindow extends PopupWindow {
  #parts;
  #input = null;
  #field = null;
  #resting = null;
  #info = null;
  /**
   * The native address field taken out of flow as the edit panel, over the resting pill.
   *
   * @param dependencies What every popup window needs.
   * @param parts How to find the field, its input, its toolbar, the page, the site window and the dropdown.
   */
  constructor(dependencies, parts) {
    super(dependencies);
    this.#parts = parts;
  }
  get kind() {
    return "address";
  }
  get closeControl() {
    return false;
  }
  reveal(anchor) {
    const input = this.#parts.input();
    if (input === null) {
      throw new Error(MISSING_INPUT);
    }
    this.#input = input;
    this.#field = anchor;
    this.#resting = this.#restingOf(anchor);
    input.focus({ preventScroll: true });
    input.select();
    this.#addInfo(anchor);
    this.dependencies.document.addEventListener("keydown", this.#onKeydown, true);
    this.dependencies.document.addEventListener("keyup", this.#onKeyup, true);
    anchor.addEventListener("click", this.#onClick);
  }
  find() {
    const field = this.#parts.field();
    return field !== null && field.isConnected ? field : null;
  }
  createPlacer(node) {
    const resting = this.#resting;
    if (resting === null) {
      throw new Error(MISSING_RESTING);
    }
    const { document, side, timing, watchAttributes } = this.dependencies;
    const elements = () => {
      const input = this.#parts.input();
      const toolbar = this.#parts.toolbar(node);
      return input === null || toolbar === null ? null : { field: node, input, toolbar };
    };
    return new AddressFieldPanel({
      document,
      elements,
      resting,
      side,
      ...this.#parts.navigation === void 0 ? {} : { navigation: this.#parts.navigation },
      ...timing === void 0 ? {} : { timing },
      ...watchAttributes === void 0 ? {} : { watchAttributes }
    });
  }
  dismiss() {
    const input = this.#input;
    if (input !== null && this.dependencies.document.activeElement === input) {
      input.blur();
    }
  }
  releaseContent() {
    this.dependencies.document.removeEventListener("keydown", this.#onKeydown, true);
    this.dependencies.document.removeEventListener("keyup", this.#onKeyup, true);
    this.#field?.removeEventListener("click", this.#onClick);
    this.#info?.stop();
    this.#info = null;
    this.#field = null;
    this.#input = null;
    this.#resting = null;
  }
  #restingOf(anchor) {
    const field = anchor.getBoundingClientRect();
    const toolbar = this.#parts.toolbar(anchor)?.getBoundingClientRect() ?? null;
    return {
      field: { left: field.left, top: field.top, width: field.width, height: field.height },
      toolbar: toolbar === null ? { left: field.left, top: field.top, width: field.width } : { left: toolbar.left, top: toolbar.top, width: toolbar.width },
      toolbarHeight: toolbar?.height ?? 0
    };
  }
  #addInfo(anchor) {
    if (this.#parts.site === null) {
      return;
    }
    this.#info = new AddressEditInfoButton(this.dependencies.document, anchor, () => this.#parts.site?.open(anchor));
    this.#info.start();
  }
  #onKeydown = (event) => {
    const { key } = event;
    if (key === "Escape") {
      event.preventDefault();
      this.close();
      this.#parts.page()?.focus();
      return;
    }
    if (key === "Tab") {
      this.close();
    }
  };
  #onKeyup = (event) => {
    if (event.key === "Enter") {
      queueMicrotask(() => this.close());
    }
  };
  #onClick = (event) => {
    const target = event.target;
    if (target !== null && typeof target.closest === "function" && target.closest(this.#parts.dropdown) !== null) {
      this.close();
    }
  };
}
export {
  AddressEditPopupWindow
};
