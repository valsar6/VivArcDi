import { LookMarks } from "./LookMarks.js";
class SidebarColors {
  static #instances = /* @__PURE__ */ new WeakMap();
  #marks;
  #base = null;
  #override = null;
  constructor(browser) {
    this.#marks = new LookMarks(browser);
  }
  /**
   * The colors of a window, written by this class alone, so that the module that chooses the look
   * and the module that colors a workspace do not write over each other.
   *
   * @param document The browser window document; the same document gives the same colors.
   * @param browser Vivaldi's `#browser` element, used the first time.
   * @returns The colors shared by every module of that window.
   */
  static of(document, browser) {
    const existing = SidebarColors.#instances.get(document);
    if (existing !== void 0) {
      return existing;
    }
    const created = new SidebarColors(browser);
    SidebarColors.#instances.set(document, created);
    return created;
  }
  /**
   * @returns The palette of the look, or null while the look is off.
   */
  get base() {
    return this.#base;
  }
  /**
   * @returns The palette on screen, or null while the look is off.
   */
  get shown() {
    return this.#base === null ? null : this.#override ?? this.#base;
  }
  /**
   * @param palette The palette of the look, or null when the look is off: then nothing is painted.
   */
  setBase(palette) {
    this.#base = palette;
    this.#paint();
  }
  /**
   * @param palette The palette shown in place of that of the look, or null to show the look again.
   */
  setOverride(palette) {
    this.#override = palette;
    this.#paint();
  }
  #paint() {
    const { shown } = this;
    if (shown === null) {
      this.#marks.remove();
    } else {
      this.#marks.apply(shown);
    }
  }
}
export {
  SidebarColors
};
