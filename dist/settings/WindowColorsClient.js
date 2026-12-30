import { asWindowColors, READ_COLORS, WINDOW_COLORS_CHANGED, WINDOW_COLORS_CHANNEL } from "../modules/settingspage/bridge/WindowColorsProtocol.js";
class WindowColorsClient {
  #caller;
  /** @param caller The page's bridge. */
  constructor(caller) {
    this.#caller = caller;
  }
  /**
   * @returns The colors the window wears now.
   * @throws {Error} When the window does not answer, or answers something else.
   */
  async read() {
    const colors = asWindowColors(await this.#caller.call(WINDOW_COLORS_CHANNEL, READ_COLORS));
    if (colors === null) {
      throw new Error("the window answered no colors");
    }
    return colors;
  }
  /**
   * @param listener Called with the colors each time the window changes them.
   * @returns A function that removes the listener.
   */
  onChange(listener) {
    return this.#caller.listen(WINDOW_COLORS_CHANGED, (message) => {
      const colors = asWindowColors(message["colors"]);
      if (colors !== null) {
        listener(colors);
      }
    });
  }
}
export {
  WindowColorsClient
};
