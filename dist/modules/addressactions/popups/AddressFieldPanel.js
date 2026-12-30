import { watchSubtree } from "../../../core/dom/KeptElement.js";
import { FrameTask } from "../../../core/support/FrameTask.js";
import { DEFAULT_GAP, DEFAULT_MARGIN, PopupPlacement } from "./PopupPlacement.js";
const MIN_PANEL_WIDTH = 560;
const PANEL_ROOM_PROPERTY = "--vivarcdi-address-panel-room";
const Z_INDEX = 99999;
const ROW_HEIGHT = 62;
class AddressFieldPanel {
  #dependencies;
  #elements;
  #offset;
  #size;
  #originals = /* @__PURE__ */ new WeakMap();
  #frame;
  #unwatch;
  #rises = false;
  /**
   * Takes the native address field out of flow and places it over the resting pill.
   *
   * @param dependencies The document, the field, its input and its toolbar, the resting geometry and the side.
   */
  constructor(dependencies) {
    const elements = dependencies.elements();
    if (elements === null) {
      throw new Error("the address field, its input or its toolbar is missing");
    }
    const { field, toolbar } = dependencies.resting;
    this.#dependencies = dependencies;
    this.#elements = elements;
    this.#offset = { left: field.left - toolbar.left, top: field.top - toolbar.top };
    this.#size = { width: field.width, height: field.height };
    this.#frame = new FrameTask(() => this.place(), dependencies.timing);
    this.#unwatch = (dependencies.watchAttributes ?? watchSubtree(["style"]))(elements.toolbar, () => this.#frame.request());
  }
  place() {
    this.#writeField(this.#placed());
    this.#writeInput();
    this.#write(this.#elements.toolbar, "min-height", `${this.#dependencies.resting.toolbarHeight}px`, true);
    this.#write(this.#elements.toolbar, "width", `${this.#dependencies.resting.toolbar.width}px`, true);
    this.#write(this.#elements.toolbar, "min-width", `${this.#dependencies.resting.toolbar.width}px`, true);
    this.#write(this.#elements.toolbar, "max-width", `${this.#dependencies.resting.toolbar.width}px`, true);
  }
  release() {
    this.#unwatch?.();
    this.#unwatch = null;
    this.#frame.cancel();
    [this.#elements.field, this.#elements.input, this.#elements.toolbar].forEach((element) => this.#restore(element));
    this.#originals = /* @__PURE__ */ new WeakMap();
  }
  flags() {
    return { flipped: this.#rises, tall: false };
  }
  #placed() {
    const { clientWidth, clientHeight } = this.#dependencies.document.documentElement;
    const toolbar = this.#elements.toolbar.getBoundingClientRect();
    const left = toolbar.left + this.#offset.left;
    const top = this.#restingTop(toolbar);
    const width = Math.min(Math.max(this.#size.width, MIN_PANEL_WIDTH), Math.max(0, clientWidth - 2 * DEFAULT_MARGIN));
    const anchor = { left, top, right: left + this.#size.width, bottom: top + this.#size.height };
    const placement = PopupPlacement.compute({
      anchor,
      size: { width, height: ROW_HEIGHT },
      window: { width: clientWidth, height: clientHeight },
      side: this.#dependencies.side(),
      align: "over",
      margin: DEFAULT_MARGIN
    });
    const restingBottom = toolbar.top + this.#offset.top + this.#size.height;
    const below = clientHeight - top - DEFAULT_MARGIN;
    const above = restingBottom - DEFAULT_MARGIN;
    this.#rises = above > below;
    return { placement, width, bottom: clientHeight - restingBottom, room: Math.max(above, below) };
  }
  #restingTop(toolbar) {
    const top = toolbar.top + this.#offset.top;
    const bottom = this.#navigationBottom();
    return bottom === null ? top : Math.max(top, bottom + DEFAULT_GAP);
  }
  #navigationBottom() {
    const navigation = this.#dependencies.navigation?.() ?? null;
    if (navigation === null) {
      return null;
    }
    const { bottom } = navigation.getBoundingClientRect();
    return Number.isFinite(bottom) && bottom > 0 ? bottom : null;
  }
  #writeField({ placement, width, bottom, room }) {
    const field = this.#elements.field;
    this.#write(field, "position", "fixed");
    this.#write(field, "top", this.#rises ? "auto" : `${placement.top}px`);
    this.#write(field, "bottom", this.#rises ? `${bottom}px` : "auto");
    this.#write(field, "left", `${placement.left}px`);
    this.#write(field, "right", "auto", true);
    this.#write(field, "width", `${width}px`, true);
    this.#write(field, "min-width", "0", true);
    this.#write(field, "max-width", "none", true);
    this.#write(field, "transform", "none", true);
    this.#write(field, "margin", "0", true);
    this.#write(field, "overflow", "visible");
    this.#write(field, "z-index", `${Z_INDEX}`);
    this.#write(field, PANEL_ROOM_PROPERTY, `${room}px`);
  }
  #writeInput() {
    const input = this.#elements.input;
    this.#write(input, "width", "100%", true);
    this.#write(input, "min-width", "0", true);
  }
  #write(element, name, value, important = false) {
    const priority = important ? "important" : "";
    if (element.style.getPropertyValue(name) === value && element.style.getPropertyPriority(name) === priority) {
      return;
    }
    const originals = this.#originals.get(element) ?? /* @__PURE__ */ new Map();
    this.#originals.set(element, originals);
    if (!originals.has(name)) {
      originals.set(name, { value: element.style.getPropertyValue(name), priority: element.style.getPropertyPriority(name) });
    }
    element.style.setProperty(name, value, priority);
  }
  #restore(element) {
    const originals = this.#originals.get(element);
    if (originals === void 0) {
      return;
    }
    originals.forEach((original, name) => {
      if (original.value === "") {
        element.style.removeProperty(name);
      } else {
        element.style.setProperty(name, original.value, original.priority);
      }
    });
  }
}
export {
  AddressFieldPanel,
  MIN_PANEL_WIDTH,
  PANEL_ROOM_PROPERTY
};
