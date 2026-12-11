import { ANCHOR_ATTRIBUTE, TOP_PLACE } from "../../core/dom/TabBarAnchor.js";
import { FrameTask } from "../../core/support/FrameTask.js";
import { BOTTOM_FOOTER } from "../../shared/tabs/TabBarMarks.js";
const FIXED_TOP_ATTRIBUTE = "data-vivarcdi-fixed-top";
const FIXED_BOTTOM_ATTRIBUTE = "data-vivarcdi-fixed-bottom";
const FIXED_TOP_BAR = "--vivarcdi-fixed-top-bar";
const FIXED_TOP_END = "--vivarcdi-fixed-top-end";
const FIXED_FOOTER = "--vivarcdi-fixed-footer";
const FIXED_BOTTOM_END = "--vivarcdi-fixed-bottom-end";
const PROPERTIES = [FIXED_TOP_BAR, FIXED_TOP_END, FIXED_FOOTER, FIXED_BOTTOM_END];
const TOP_HOST = `[${ANCHOR_ATTRIBUTE}="${TOP_PLACE}"]`;
const OVERFLOW_SLACK = 1;
const NO_PARTS = { top: null, host: null, bottom: null, footer: null };
const watchSizes = (onResize) => new ResizeObserver(onResize);
const heightOf = (element) => element === null ? 0 : Math.ceil(element.getBoundingClientRect().height);
const present = (parts) => Object.values(parts).filter((part) => part !== null);
class FixedEnds {
  #document;
  #selectors;
  #sizes;
  #task;
  #watch = null;
  #column = null;
  #parts = NO_PARTS;
  /**
   * Keeps the two ends of the sidebar fixed while the column scrolls: marks Vivaldi's toolbars above
   * and below the tab list for `column-scroll.css`, and writes on the column the heights its sticky
   * offsets, scroll bar track and scroll padding need.
   *
   * @param document The browser window document.
   * @param selectors Selectors of the two toolbars.
   * @param options Replaceable in tests.
   */
  constructor(document, selectors, options = {}) {
    this.#document = document;
    this.#selectors = selectors;
    this.#sizes = options.sizes ?? watchSizes;
    this.#task = new FrameTask(() => this.#measure(), options.timing);
  }
  /**
   * Follows the parts of the column: only the direct children of the column count, because sticky
   * would not hold deeper.
   *
   * @param column The marked column of the tab bar, or null when there is none.
   */
  sync(column) {
    if (column !== this.#column) {
      this.#clear();
      this.#column = column;
    }
    const parts = column === null ? NO_PARTS : this.#find(column);
    this.#mark(this.#parts.top, parts.top, FIXED_TOP_ATTRIBUTE);
    this.#mark(this.#parts.bottom, parts.bottom, FIXED_BOTTOM_ATTRIBUTE);
    this.#observe(parts);
    this.#parts = parts;
    if (column !== null) {
      this.#task.request();
    }
  }
  /**
   * Removes the marks and the heights and stops observing.
   */
  stop() {
    this.sync(null);
    this.#task.cancel();
    this.#watch?.disconnect();
    this.#watch = null;
  }
  #find(column) {
    const children = Array.from(column.children);
    const child = (selector) => children.find((element) => element.matches(selector)) ?? null;
    return { top: child(this.#selectors.top), host: child(TOP_HOST), bottom: child(this.#selectors.bottom), footer: child(BOTTOM_FOOTER) };
  }
  #mark(previous, current, attribute) {
    if (previous !== current) {
      previous?.removeAttribute(attribute);
    }
    if (current !== null && !current.hasAttribute(attribute)) {
      current.setAttribute(attribute, "");
    }
  }
  #observe(parts) {
    const current = present(parts);
    const previous = present(this.#parts);
    previous.filter((part) => !current.includes(part)).forEach((part) => this.#watch?.unobserve(part));
    const added = current.filter((part) => !previous.includes(part));
    if (added.length === 0) {
      return;
    }
    const watch = this.#watch ??= this.#sizes(() => this.#task.request());
    added.forEach((part) => watch.observe(part));
  }
  #measure() {
    const column = this.#column;
    if (column === null) {
      return;
    }
    const { top, host, bottom, footer } = this.#parts;
    const footerHeight = footer !== null && this.#positionOf(footer) !== "absolute" ? heightOf(footer) : 0;
    const overflows = column.scrollHeight > column.clientHeight + OVERFLOW_SLACK;
    const heights = [
      [FIXED_TOP_BAR, heightOf(top)],
      [FIXED_TOP_END, heightOf(top) + heightOf(host)],
      [FIXED_FOOTER, footerHeight],
      [FIXED_BOTTOM_END, overflows ? heightOf(bottom) + footerHeight : 0]
    ];
    heights.forEach(([name, height]) => {
      const value = `${height}px`;
      if (column.style.getPropertyValue(name) !== value) {
        column.style.setProperty(name, value);
      }
    });
  }
  #positionOf(element) {
    return this.#document.defaultView?.getComputedStyle(element).position ?? "";
  }
  #clear() {
    PROPERTIES.forEach((name) => this.#column?.style.removeProperty(name));
  }
}
export {
  FIXED_BOTTOM_ATTRIBUTE,
  FIXED_BOTTOM_END,
  FIXED_FOOTER,
  FIXED_TOP_ATTRIBUTE,
  FIXED_TOP_BAR,
  FIXED_TOP_END,
  FixedEnds
};
