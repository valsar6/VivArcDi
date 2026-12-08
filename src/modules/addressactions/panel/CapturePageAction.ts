import { nativeClick } from '../NativeClick.js';
import type { PageAction, PageActionOutcome, Unavailable } from './PageAction.js';
import { PANEL_REASONS, PANEL_TEXTS } from './PanelTexts.js';

const MISSING_BUTTON = 'the CaptureImages button';

export class CapturePageAction implements PageAction {
  public readonly id = 'capture';
  #find: () => HTMLElement | null;
  #close: () => void;

  /**
   * Opens Vivaldi's capture by pressing the button of its status bar.
   *
   * @param find Finds that button, null while the status bar is hidden or an overlay.
   * @param close Closes the panel, before the press.
   */
  constructor(find: () => HTMLElement | null, close: () => void) {
    this.#find = find;
    this.#close = close;
  }

  /**
   * @returns The name of the button.
   */
  public label(): string {
    return PANEL_TEXTS.capture;
  }

  /**
   * @returns Why there is nothing to press, or null.
   */
  public unavailable(): Unavailable | null {
    return this.#find() === null ? { tooltip: PANEL_REASONS.noStatusBar, missing: MISSING_BUTTON } : null;
  }

  /**
   * Closes the panel first, so that it is not on screen when the selection opens.
   *
   * @returns `stay`: the panel is closed already.
   */
  public run(): PageActionOutcome {
    const target = this.#find();
    if (target !== null) {
      this.#close();
      nativeClick(target);
    }
    return 'stay';
  }
}
