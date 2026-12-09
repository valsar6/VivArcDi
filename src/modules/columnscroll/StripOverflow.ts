import { FrameTask } from '../../core/support/FrameTask.js';
import type { FrameTiming } from '../../core/support/FrameTask.js';
import { STRIP_WATCHERS } from './StripWatchers.js';
import type { StripWatchers } from './StripWatchers.js';

export const STRIP_OVERFLOW_PROPERTY = '--vivarcdi-strip-overflow';

export interface StripSelectors {
  column: string;
  strip: string;
}

export class StripOverflow {
  #document: Document;
  #selectors: StripSelectors;
  #watchers: StripWatchers;
  #task: FrameTask;
  #column: HTMLElement | null = null;
  #strip: HTMLElement | null = null;
  #unwatchStrip: Array<() => void> = [];
  #unwatchTree: (() => void) | null = null;

  /**
   * Gives the column the height of the tabs that overflow Vivaldi's tab strip. Vivaldi caps the
   * strip at the room left and places its slots absolutely, so the strip cannot grow by styles
   * alone; `column-scroll.css` reserves this height under the strip and lets the tabs show. The
   * strip is measured only when its tabs or its size change, or when Vivaldi replaces it or the
   * column, because each measure forces a layout.
   *
   * @param document The browser window document.
   * @param selectors Selectors of the column and of the tab strip.
   * @param watchers Report changes of the strip and of the document, replaceable in tests.
   * @param timing Frame scheduling for the measures, replaceable in tests.
   */
  constructor(document: Document, selectors: StripSelectors, watchers: StripWatchers = STRIP_WATCHERS, timing: FrameTiming = {}) {
    this.#document = document;
    this.#selectors = selectors;
    this.#watchers = watchers;
    this.#task = new FrameTask(() => this.#measure(), timing);
  }

  /**
   * Measures now and again whenever the tabs, the strip or the column change.
   */
  public start(): void {
    this.#watchStrip(this.#document.querySelector<HTMLElement>(this.#selectors.strip));
    this.#measure();
    this.#unwatchTree ??= this.#watchers.tree(this.#document, () => this.#follow());
  }

  /**
   * Removes the reserved height and stops watching.
   */
  public stop(): void {
    this.#task.cancel();
    this.#unwatchTree?.();
    this.#unwatchTree = null;
    this.#watchStrip(null);
    this.#column?.style.removeProperty(STRIP_OVERFLOW_PROPERTY);
    this.#column = null;
  }

  #follow(): void {
    const strip = this.#document.querySelector<HTMLElement>(this.#selectors.strip);
    const column = this.#document.querySelector<HTMLElement>(this.#selectors.column);
    const changed = strip !== this.#strip || column !== this.#column;
    if (strip !== this.#strip) {
      this.#watchStrip(strip);
    }
    if (changed) {
      this.#task.request();
    }
  }

  #watchStrip(strip: HTMLElement | null): void {
    this.#unwatchStrip.forEach((unwatch) => unwatch());
    this.#unwatchStrip = strip === null ? [] : [
      this.#watchers.content(strip, () => this.#task.request()),
      this.#watchers.size(strip, () => this.#task.request()),
    ];
    this.#strip = strip;
  }

  #measure(): void {
    const column = this.#document.querySelector<HTMLElement>(this.#selectors.column);
    const strip = this.#strip;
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
}
