import type { BrowserWindows } from '../../core/browser/BrowserWindows.js';
import type { Logger } from '../../core/support/Logger.js';

export class WindowIdentity {
  /**
   * @param isPrivate Whether this is a private window; a window of unknown kind counts as one.
   * @param id The id of this window, when it is known.
   */
  constructor(
    public readonly isPrivate: boolean,
    public readonly id?: number,
  ) {}

  /**
   * @param windows The `chrome.windows` of this window.
   * @param logger Receives the failure of the read.
   * @returns What this window is; never rejects.
   */
  public static async read(windows: BrowserWindows, logger: Logger): Promise<WindowIdentity> {
    if (!windows.available) {
      return new WindowIdentity(true);
    }
    try {
      const { id, incognito } = await windows.current();
      return new WindowIdentity(incognito !== false, id);
    } catch (error) {
      logger.error('could not tell the kind of this window: it counts as private', error);
      return new WindowIdentity(true);
    }
  }

  /**
   * @returns The id of this window; rejects when the window has none.
   */
  public requireId(): Promise<number> {
    return this.id === undefined
      ? Promise.reject(new Error('The current window has no id'))
      : Promise.resolve(this.id);
  }
}
