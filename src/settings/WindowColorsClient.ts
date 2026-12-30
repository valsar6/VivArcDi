import { asWindowColors, READ_COLORS, WINDOW_COLORS_CHANGED, WINDOW_COLORS_CHANNEL } from '../modules/settingspage/bridge/WindowColorsProtocol.js';
import type { WindowColors } from '../modules/settingspage/bridge/WindowColorsProtocol.js';
import type { BridgeCaller } from './BridgeCaller.js';

/** Where the page learns the colors of its window. */
export interface WindowColorsApi {
  read(): Promise<WindowColors>;
  onChange(listener: (colors: WindowColors) => void): () => void;
}

/** Page side of the color channel. */
export class WindowColorsClient implements WindowColorsApi {
  readonly #caller: BridgeCaller;

  /** @param caller The page's bridge. */
  constructor(caller: BridgeCaller) {
    this.#caller = caller;
  }

  /**
   * @returns The colors the window wears now.
   * @throws {Error} When the window does not answer, or answers something else.
   */
  public async read(): Promise<WindowColors> {
    const colors = asWindowColors(await this.#caller.call(WINDOW_COLORS_CHANNEL, READ_COLORS));
    if (colors === null) {
      throw new Error('the window answered no colors');
    }
    return colors;
  }

  /**
   * @param listener Called with the colors each time the window changes them.
   * @returns A function that removes the listener.
   */
  public onChange(listener: (colors: WindowColors) => void): () => void {
    return this.#caller.listen(WINDOW_COLORS_CHANGED, (message) => {
      const colors = asWindowColors(message['colors']);
      if (colors !== null) {
        listener(colors);
      }
    });
  }
}
