import { systemTimers } from "../../core/support/Timers.js";
import { NEUTRAL_COLORS, PageColors } from "./PageColors.js";
const COLORED_ATTRIBUTE = "data-vivarcdi-colors";
const COLORS_WAIT_MS = 300;
class PageLook {
  #root;
  #prefersDark;
  #logger;
  #timers;
  #wait = null;
  /** @param services What the look needs. */
  constructor({ root, prefersDark, logger, timers = systemTimers }) {
    this.#root = root;
    this.#prefersDark = prefersDark;
    this.#logger = logger;
    this.#timers = timers;
  }
  /**
   * Asks the window for its colors and follows them. The page stays unpainted until they come, for at
   * most `COLORS_WAIT_MS`; then it takes the neutral colors, until the window answers. A refused request
   * does not cut the wait, because a window that is still starting sends its colors by itself.
   *
   * @param window The colors of the window, or null when the page cannot ask.
   */
  start(window) {
    if (window === null) {
      this.#neutral();
      return;
    }
    this.#wait = this.#timers.set(() => this.#neutral(), COLORS_WAIT_MS);
    window.onChange((colors) => this.#wear(colors));
    window.read().then(
      (colors) => this.#wear(colors),
      (error) => this.#logger.warn("the window did not tell its colors", error)
    );
  }
  #wear(colors) {
    const style = PageColors.of(colors);
    if (style === null) {
      this.#logger.warn("the page cannot read the colors of the window", colors);
      this.#neutral();
      return;
    }
    this.#paint(style);
  }
  #neutral() {
    this.#paint(PageColors.of(NEUTRAL_COLORS[this.#prefersDark() ? "dark" : "light"]));
  }
  #paint({ dark, properties }) {
    this.#timers.clear(this.#wait);
    Object.entries(properties).forEach(([name, value]) => this.#root.style.setProperty(name, value));
    this.#root.style.setProperty("color-scheme", dark ? "dark" : "light");
    this.#root.setAttribute(COLORED_ATTRIBUTE, dark ? "dark" : "light");
  }
}
export {
  COLORED_ATTRIBUTE,
  COLORS_WAIT_MS,
  PageLook
};
