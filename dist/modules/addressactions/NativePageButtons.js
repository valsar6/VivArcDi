import { watchSubtree } from "../../core/dom/KeptElement.js";
import { FrameTask } from "../../core/support/FrameTask.js";
const PAGE_BUTTONS_ATTRIBUTE = "data-vivarcdi-page-buttons";
const NATIVE_PAGE_BUTTON_ATTRIBUTE = "data-vivarcdi-native-page-button";
const NATIVE_PAGE_BUTTON_POPUP = `[${NATIVE_PAGE_BUTTON_ATTRIBUTE}] .button-popup`;
const TOOLBAR_CLASS = "button-toolbar";
const TRANSLATE_CLASS_COUNT = 2;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function sameElements(first, second) {
  return first.size === second.size && [...first].every((element) => second.has(element));
}
function isTranslateButton(element) {
  const classes = (element.getAttribute("class") ?? "").split(/\s+/).filter(Boolean);
  return classes.length === TRANSLATE_CLASS_COUNT && classes.includes(TOOLBAR_CLASS) && classes.some((name) => UUID.test(name));
}
class NativePageButtons {
  #dependencies;
  #task;
  #unwatch = null;
  #marked = /* @__PURE__ */ new Set();
  /**
   * Vivaldi draws the item as a `.button-toolbar` div whose inner button holds the click handlers.
   *
   * @param document The document of the window.
   * @returns The button of the marked Translate item, or null while it is not drawn.
   */
  static find(document) {
    const marked = document.querySelector(`[${NATIVE_PAGE_BUTTON_ATTRIBUTE}]`);
    return marked?.querySelector("button") ?? marked;
  }
  /**
   * Marks what the stylesheet hides of Vivaldi's page buttons in the address field of the tab bar. The
   * Translate button has no class of its own, so it is recognized by the shape of its classes and marked.
   *
   * @param dependencies The document, the root, the selector of the field items and the frame services.
   */
  constructor(dependencies) {
    this.#dependencies = dependencies;
    this.#task = new FrameTask(() => this.#mark(), dependencies.timing);
  }
  /**
   * Marks the root and the Translate button, and follows what Vivaldi redraws, once per frame at most.
   */
  start() {
    const { root, watch = watchSubtree() } = this.#dependencies;
    root.setAttribute(PAGE_BUTTONS_ATTRIBUTE, "");
    this.#mark();
    this.#unwatch ??= watch(root, () => this.#task.request());
  }
  /**
   * Stops following and removes every mark, so that Vivaldi's buttons show again.
   */
  stop() {
    this.#unwatch?.();
    this.#unwatch = null;
    this.#task.cancel();
    this.#dependencies.root.removeAttribute(PAGE_BUTTONS_ATTRIBUTE);
    (/* @__PURE__ */ new Set([...this.#items(), ...this.#marked])).forEach((element) => element.removeAttribute(NATIVE_PAGE_BUTTON_ATTRIBUTE));
    this.#marked = /* @__PURE__ */ new Set();
  }
  #mark() {
    const marked = /* @__PURE__ */ new Set();
    this.#items().forEach((element) => {
      const translate = isTranslateButton(element);
      element.toggleAttribute(NATIVE_PAGE_BUTTON_ATTRIBUTE, translate);
      if (translate) marked.add(element);
    });
    const changed = !sameElements(this.#marked, marked);
    this.#marked.forEach((element) => {
      if (!marked.has(element)) element.removeAttribute(NATIVE_PAGE_BUTTON_ATTRIBUTE);
    });
    this.#marked = marked;
    if (changed) this.#dependencies.changed?.();
  }
  #items() {
    return Array.from(this.#dependencies.document.querySelectorAll(this.#dependencies.items));
  }
}
export {
  NATIVE_PAGE_BUTTON_ATTRIBUTE,
  NATIVE_PAGE_BUTTON_POPUP,
  NativePageButtons,
  PAGE_BUTTONS_ATTRIBUTE
};
