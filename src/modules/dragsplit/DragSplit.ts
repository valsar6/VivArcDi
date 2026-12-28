import { Module } from '../../core/boot/Module.js';
import type { ModuleContext } from '../../core/boot/Module.js';
import { ROW_DRAG_END, ROW_DRAG_MOVE, ROW_DRAG_RELEASE, ROW_DRAG_START } from '../../shared/dragdrop/RowDragEvents.js';
import type { RowDragEvent } from '../../shared/dragdrop/RowDragEvents.js';
import { TabTiler } from '../../shared/tabs/TabTiler.js';
import { DragSession } from './DragSession.js';
import { DropAreaOverlay } from './DropAreaOverlay.js';
import { SavedPageTab } from './SavedPageTab.js';
import { SplitDrop } from './SplitDrop.js';
import { SplitState } from './SplitState.js';

const CONTAINER_SELECTOR = 'webviewContainer';

export class DragSplit extends Module {
  public static override id = 'drag-split';

  #context: ModuleContext | null = null;
  #state: SplitState | null = null;
  #drop: SplitDrop | null = null;
  #session: DragSession | null = null;
  #warnedAboutContainer = false;
  #onStart = (event: Event): void => this.#begin(event as RowDragEvent);
  #onMove = (event: Event): void => {
    const { x, y } = (event as RowDragEvent).detail;
    this.#session?.move({ x, y });
  };
  #onRelease = (event: Event): void => this.#session?.release(event);
  #onEnd = (): void => {
    this.#session?.end();
    this.#session = null;
  };

  /**
   * Starts the module: while a link of a folder or a Favorites tile is dragged, shows where on the page it
   * can be dropped to open it side by side with the page on screen. Without `chrome.tabs` it does nothing.
   *
   * @param context What the module may use.
   */
  public override start(context: ModuleContext): void {
    const { tabs, logger, document, runtime, activeWorkspace, bookmarkWriter, notices } = context;
    if (!tabs.available) {
      logger.warn('chrome.tabs is missing: Drag split is off');
      return;
    }
    const saved = new SavedPageTab({ tabs, shown: (): string | null => activeWorkspace.current, bookmarks: bookmarkWriter, logger });
    this.#context = context;
    this.#state = new SplitState({ tabs, runtime, saved });
    this.#drop = new SplitDrop({ state: this.#state, saved, tiler: new TabTiler(tabs), tabs, notices, logger: logger.child('SplitDrop') });
    document.addEventListener(ROW_DRAG_START, this.#onStart);
    document.addEventListener(ROW_DRAG_MOVE, this.#onMove);
    document.addEventListener(ROW_DRAG_RELEASE, this.#onRelease);
    document.addEventListener(ROW_DRAG_END, this.#onEnd);
  }

  /**
   * Removes the listeners and the overlay of a drag in progress.
   */
  public override stop(): void {
    const document = this.#context?.document;
    document?.removeEventListener(ROW_DRAG_START, this.#onStart);
    document?.removeEventListener(ROW_DRAG_MOVE, this.#onMove);
    document?.removeEventListener(ROW_DRAG_RELEASE, this.#onRelease);
    document?.removeEventListener(ROW_DRAG_END, this.#onEnd);
    this.#onEnd();
    this.#context = null;
    this.#state = null;
    this.#drop = null;
  }

  #begin(event: RowDragEvent): void {
    this.#session?.end();
    const { kind, id, x, y } = event.detail;
    this.#session = this.#sessionFor({ kind, id });
    this.#session?.start({ x, y });
  }

  #sessionFor(page: { kind: 'link' | 'tile'; id: string }): DragSession | null {
    const context = this.#context;
    const container = this.#container();
    if (context === null || this.#state === null || this.#drop === null || container === null) {
      return null;
    }
    const overlay = new DropAreaOverlay({ document: context.document, view: context.document.defaultView ?? globalThis, container, onCancel: (): void => session.end() });
    const session = new DragSession(page, {
      overlay,
      state: this.#state,
      drop: this.#drop,
      logger: context.logger.child('DragSession'),
    });
    return session;
  }

  #container(): HTMLElement | null {
    const context = this.#context;
    const found = context?.selectors.has(CONTAINER_SELECTOR) === true ? context.document.querySelector<HTMLElement>(context.selectors.get(CONTAINER_SELECTOR)) : null;
    if (found === null && !this.#warnedAboutContainer) {
      this.#warnedAboutContainer = true;
      context?.logger.warn('the page area of Vivaldi is missing: no drop area for a dragged link or tile');
    }
    return found;
  }
}
