const VERTICAL_CLASSES = ["tabs-left", "tabs-right"];
class TabBarPosition {
  #document;
  #browserSelector;
  /**
   * Tells where Vivaldi's tab bar is, from the classes Vivaldi sets on the browser element for the
   * `vivaldi.tabs.bar.position` preference, never from the size of the window.
   *
   * @param document The browser window document.
   * @param browserSelector Selector of the browser element, `browser` in the selector catalog.
   */
  constructor(document, browserSelector) {
    this.#document = document;
    this.#browserSelector = browserSelector;
  }
  /**
   * @returns The browser element, null when it is not in the document.
   */
  get browser() {
    return this.#document.querySelector(this.#browserSelector);
  }
  /**
   * @returns Whether the tab bar is on the left or on the right. False when it is at the top, at the
   *   bottom or hidden, and also when the position cannot be read, so that a section is never drawn over
   *   the tabs of a horizontal bar.
   */
  get vertical() {
    const browser = this.browser;
    return browser !== null && VERTICAL_CLASSES.some((name) => browser.classList.contains(name));
  }
}
export {
  TabBarPosition
};
