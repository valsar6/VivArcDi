import { watchSubtree } from "../../core/dom/KeptElement.js";
import { FrameTask } from "../../core/support/FrameTask.js";
const TABINDEX = "tabindex";
const REACHABLE = "0";
class NewTabFocus {
  #deps;
  #task;
  #unwatch = null;
  #before = /* @__PURE__ */ new WeakMap();
  /**
   * Makes Vivaldi's `NewTab` button in the tab bar reachable with Tab, which Vivaldi does not: the
   * button gets `tabindex="0"` now and again when Vivaldi replaces it or rewrites the attribute,
   * and gets its own value back when the module stops.
   *
   * @param dependencies The document, Vivaldi's button, the watched root and the test seams.
   */
  constructor(dependencies) {
    this.#deps = dependencies;
    this.#task = new FrameTask(() => this.#sync(), dependencies.timing);
  }
  /**
   * Sets the attribute now and starts watching for Vivaldi's redraws.
   */
  start() {
    this.#sync();
    const watch = this.#deps.watch ?? watchSubtree([TABINDEX]);
    this.#unwatch ??= watch(this.#deps.root, () => this.#task.request());
  }
  /**
   * Stops watching and gives every button its value back.
   */
  stop() {
    this.#unwatch?.();
    this.#unwatch = null;
    this.#task.cancel();
    this.#matches().forEach((button) => this.#restore(button));
  }
  #sync() {
    this.#matches().forEach((button) => {
      if (button.getAttribute(TABINDEX) === REACHABLE) {
        return;
      }
      if (!this.#before.has(button)) {
        this.#before.set(button, button.getAttribute(TABINDEX));
      }
      button.setAttribute(TABINDEX, REACHABLE);
    });
  }
  #restore(button) {
    const value = this.#before.get(button);
    if (value === void 0) {
      return;
    }
    if (value === null) {
      button.removeAttribute(TABINDEX);
      return;
    }
    button.setAttribute(TABINDEX, value);
  }
  #matches() {
    return [...this.#deps.document.querySelectorAll(this.#deps.selector)];
  }
}
export {
  NewTabFocus
};
