import { systemTimers } from "../../../core/support/Timers.js";
import { FLOATING_ATTRIBUTE } from "../FloatingPopup.js";
import { nativeClick } from "../NativeClick.js";
import { DEFAULT_GAP, DEFAULT_MARGIN, PopupPlacement } from "./PopupPlacement.js";
import { PopupWindow } from "./PopupWindow.js";
const PROPERTY_PREFIX = "--vivarcdi-popup-";
const WIDTH_PROPERTY = "--popupWidth";
const NAMES = ["top", "left", "width", "max-height"];
const MIN_ROOM = 120;
const PRESS_AGAIN_MS = 300;
const NO_POPUP = "the site info button is gone: the popup cannot open";
class SitePopupPlacer {
  #node;
  #anchor;
  #document;
  #side;
  #width = 0;
  #signature = "";
  #flags = { flipped: false, tall: false };
  #written = {};
  constructor(node, anchor, document, side) {
    this.#node = node;
    this.#anchor = anchor;
    this.#document = document;
    this.#side = side;
    this.#measure();
  }
  place() {
    if (this.#signatureOf() !== this.#signature) {
      this.#node.removeAttribute(FLOATING_ATTRIBUTE);
      this.#measure();
    }
    this.#node.setAttribute(FLOATING_ATTRIBUTE, "");
    const { clientWidth, clientHeight } = this.#document.documentElement;
    const size = { width: this.#width, height: this.#node.getBoundingClientRect().height };
    const placement = PopupPlacement.compute({
      anchor: this.#anchor.getBoundingClientRect(),
      size,
      window: { width: clientWidth, height: clientHeight },
      side: this.#side()
    });
    this.#flags = { flipped: placement.flipped, tall: size.height > placement.maxHeight };
    const anchor = this.#anchor.getBoundingClientRect();
    const room = placement.flipped ? anchor.top - DEFAULT_GAP - DEFAULT_MARGIN : clientHeight - placement.top - DEFAULT_MARGIN;
    this.#write({
      top: placement.top,
      left: placement.left,
      width: Math.min(this.#width, clientWidth),
      "max-height": Math.max(MIN_ROOM, room)
    });
  }
  flags() {
    return this.#flags;
  }
  release() {
    this.#node.removeAttribute(FLOATING_ATTRIBUTE);
    NAMES.forEach((name) => this.#node.style.removeProperty(`${PROPERTY_PREFIX}${name}`));
    this.#written = {};
  }
  #measure() {
    this.#width = this.#node.getBoundingClientRect().width;
    this.#signature = this.#signatureOf();
  }
  #signatureOf() {
    return `${this.#node.className}|${this.#node.style.getPropertyValue(WIDTH_PROPERTY)}`;
  }
  #write(values) {
    for (const name of NAMES) {
      const value = `${values[name]}px`;
      if (this.#written[name] !== value) {
        this.#node.style.setProperty(`${PROPERTY_PREFIX}${name}`, value);
        this.#written[name] = value;
      }
    }
  }
}
class SiteSettingsPopupWindow extends PopupWindow {
  #parts;
  #openBefore = /* @__PURE__ */ new Set();
  #again = null;
  /**
   * The site info popup of Vivaldi, left in place and pinned under the button that opened it.
   *
   * @param dependencies What every popup window needs.
   * @param parts How to find the native button and the native popup.
   */
  constructor(dependencies, parts) {
    super(dependencies);
    this.#parts = parts;
  }
  get kind() {
    return "site";
  }
  reveal() {
    this.#openBefore = new Set(this.#parts.popups());
    this.#press(NO_POPUP);
    const timers = this.dependencies.timers ?? systemTimers;
    this.#again = timers.set(() => this.#pressAgain(), PRESS_AGAIN_MS);
  }
  find() {
    return this.#parts.popups().find((popup) => !this.#openBefore.has(popup)) ?? null;
  }
  releaseContent() {
    this.#openBefore = /* @__PURE__ */ new Set();
    if (this.#again !== null) {
      (this.dependencies.timers ?? systemTimers).clear(this.#again);
      this.#again = null;
    }
  }
  createPlacer(node, anchor) {
    const { document, side } = this.dependencies;
    return new SitePopupPlacer(node, anchor, document, side);
  }
  dismiss() {
    this.#press("the site info button is gone: the popup cannot be asked to close");
  }
  #pressAgain() {
    this.#again = null;
    if (!this.isOpen() || this.find() !== null) {
      return;
    }
    try {
      this.#press(NO_POPUP);
    } catch (error) {
      this.dependencies.logger.error("the site info popup could not be asked again", error);
    }
  }
  #press(missing) {
    const native = this.#parts.button();
    if (native === null) {
      throw new Error(missing);
    }
    nativeClick(native);
  }
}
export {
  SiteSettingsPopupWindow
};
