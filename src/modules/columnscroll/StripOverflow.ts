import { FrameTask } from '../../core/support/FrameTask.js';
import type { FrameTiming } from '../../core/support/FrameTask.js';
import { HIDDEN_ATTRIBUTE } from '../../shared/tabs/HiddenAttribute.js';

export type StripWatcher = (target: Node, onChange: () => void) => () => void;

export const STRIP_OVERFLOW_PROPERTY = '--vivarcdi-strip-overflow';
export const STRIP_FRAME_ATTRIBUTE = 'data-vivarcdi-strip-frame';

export interface StripSelectors {
  column: string;
  strip: string;
}

const watchTabs: StripWatcher = (target, onChange) => {
  const observer = new MutationObserver(onChange);
  observer.observe(target, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class', HIDDEN_ATTRIBUTE] });
  return () => observer.disconnect();
};

export class StripOverflow {
  #document: Document;
  #selectors: StripSelectors;
  #watch: StripWatcher;
  #task: FrameTask;
  #column: HTMLElement | null = null;
  #frame: HTMLElement | null = null;
  #unwatch: (() => void) | null = null;

  /**
   * Gives the column the height of the tabs that overflow Vivaldi's tab strip. Vivaldi caps the
   * strip at the room left and places its slots absolutely, so the strip cannot grow by styles
   * alone; `column-scroll.css` reserves this height under the strip and lets the tabs show. It also
   * marks the strip's frame for `column-scroll.css`.
   *
   * @param document The browser window document.
   * @param selectors Selectors of the column and of the tab strip.
   * @param watch Reports changes of the tabs, replaceable in tests.
   * @param timing Frame scheduling for the measures, replaceable in tests.
   */
  constructor(document: Document, selectors: StripSelectors, watch: StripWatcher = watchTabs, timing: FrameTiming = {}) {
    this.#document = document;
    this.#selectors = selectors;
    this.#watch = watch;
    this.#task = new FrameTask(() => this.#measure(), timing);
  }

  /**
   * Measures now and again whenever the tabs change.
   */
  public start(): void {
    this.#measure();
    this.#unwatch ??= this.#watch(this.#document, () => this.#task.request());
  }

  /**
   * Removes the reserved height and stops watching.
   */
  public stop(): void {
    this.#task.cancel();
    this.#unwatch?.();
    this.#unwatch = null;
    this.#column?.style.removeProperty(STRIP_OVERFLOW_PROPERTY);
    this.#column = null;
    this.#follow(null);
  }

  #measure(): void {
    const column = this.#document.querySelector<HTMLElement>(this.#selectors.column);
    const strip = this.#document.querySelector<HTMLElement>(this.#selectors.strip);
    this.#follow(strip?.parentElement ?? null);
    if (this.#column !== column) {
      this.#column?.style.removeProperty(STRIP_OVERFLOW_PROPERTY);
      this.#column = column;
    }
    if (column === null || strip === null) {
      return;
    }
    const value = `${Math.max(0, strip.scrollHeight - strip.clientHeight)}px`;
    if (column.style.getPropertyValue(STRIP_OVERFLOW_PROPERTY) !== value) {
      column.style.setProperty(STRIP_OVERFLOW_PROPERTY, value);
    }
  }

  #follow(frame: HTMLElement | null): void {
    if (this.#frame === frame) {
      return;
    }
    this.#frame?.removeAttribute(STRIP_FRAME_ATTRIBUTE);
    frame?.setAttribute(STRIP_FRAME_ATTRIBUTE, '');
    this.#frame = frame;
  }
}
