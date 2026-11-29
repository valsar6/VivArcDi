import type { SubtreeWatcher } from '../../core/dom/KeptElement.js';
import type { FrameTiming } from '../../core/support/FrameTask.js';

export const FLOATING_ATTRIBUTE = 'data-vivarcdi-floating';

export interface FloatingPopupOptions {
  document: Document;
  root: Element;
  popup: string;
  container: () => HTMLElement | null;
  watch?: SubtreeWatcher;
  watchAttributes?: SubtreeWatcher;
  observeResize?: (target: Element, run: () => void) => () => void;
  timing?: FrameTiming;
}

export class FloatingPopup {
  /**
   * Pins an open address popup to the window so the sidebar cannot clip it.
   *
   * @param options The document, the root to watch, the popup selector and the column.
   */
  constructor(public readonly options: FloatingPopupOptions) {}

  /**
   * Starts watching the root for a popup.
   */
  public start(): void {}

  /**
   * Releases the popup and removes every watcher.
   */
  public stop(): void {}
}
