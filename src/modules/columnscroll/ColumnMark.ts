import { FrameTask } from '../../core/support/FrameTask.js';
import type { FrameTiming } from '../../core/support/FrameTask.js';

export type ColumnWatcher = (target: Node, onChange: () => void) => () => void;
export type ColumnListener = (column: HTMLElement | null) => void;

export const COLUMN_SCROLL_ATTRIBUTE = 'data-vivarcdi-column-scroll';

export interface ColumnSelectors {
  column: string;
  verticalBar: string;
}

const watchTree: ColumnWatcher = (target, onChange) => {
  const observer = new MutationObserver(onChange);
  observer.observe(target, { childList: true, subtree: true });
  return () => observer.disconnect();
};

export class ColumnMark {
  #document: Document;
  #selectors: ColumnSelectors;
  #watch: ColumnWatcher;
  #task: FrameTask;
  #marked: HTMLElement | null = null;
  #unwatch: (() => void) | null = null;
  #listeners: ColumnListener[] = [];

  /**
   * Marks the column of the vertical tab bar, so that `column-scroll.css` makes it the one scroller
   * of the sidebar. Vivaldi builds a new column when the layout changes, so the whole document is
   * watched and the mark moves to the new one.
   *
   * @param document The browser window document.
   * @param selectors Selectors of the column and of the vertical tab bar.
   * @param watch Reports added and removed nodes anywhere in the document, replaceable in tests.
   * @param timing Frame scheduling for the repairs, replaceable in tests.
   */
  constructor(document: Document, selectors: ColumnSelectors, watch: ColumnWatcher = watchTree, timing: FrameTiming = {}) {
    this.#document = document;
    this.#selectors = selectors;
    this.#watch = watch;
    this.#task = new FrameTask(() => this.#sync(), timing);
  }

  /**
   * Tells a listener the marked column after every check, also when it did not change, so that it
   * can follow what Vivaldi added or removed in it.
   *
   * @param listener Called with the marked column, or null when no column is marked.
   * @returns A function that stops telling it.
   */
  public follow(listener: ColumnListener): () => void {
    this.#listeners = [...this.#listeners, listener];
    return () => {
      this.#listeners = this.#listeners.filter((candidate) => candidate !== listener);
    };
  }

  /**
   * Marks the column now and keeps the mark on it while Vivaldi redraws.
   */
  public start(): void {
    this.#sync();
    this.#unwatch ??= this.#watch(this.#document, () => this.#task.request());
  }

  /**
   * Removes the mark and stops watching.
   */
  public stop(): void {
    this.#task.cancel();
    this.#unwatch?.();
    this.#unwatch = null;
    this.#marked?.removeAttribute(COLUMN_SCROLL_ATTRIBUTE);
    this.#marked = null;
  }

  #sync(): void {
    const column = this.#document.querySelector<HTMLElement>(this.#selectors.column);
    const wanted = column !== null && this.#document.querySelector(this.#selectors.verticalBar) !== null ? column : null;
    if (wanted !== this.#marked) {
      this.#marked?.removeAttribute(COLUMN_SCROLL_ATTRIBUTE);
      wanted?.setAttribute(COLUMN_SCROLL_ATTRIBUTE, '');
      this.#marked = wanted;
    }
    this.#listeners.forEach((listener) => listener(wanted));
  }
}
