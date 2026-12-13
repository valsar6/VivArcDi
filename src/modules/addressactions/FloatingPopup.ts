import { watchSubtree } from '../../core/dom/KeptElement.js';
import type { SubtreeWatcher } from '../../core/dom/KeptElement.js';
import { FrameTask } from '../../core/support/FrameTask.js';
import type { FrameTiming } from '../../core/support/FrameTask.js';
import { isLeaving } from './PopupLeaving.js';

export const FLOATING_ATTRIBUTE = 'data-vivarcdi-floating';

const PROPERTY_PREFIX = '--vivarcdi-popup-';
const WIDTH_PROPERTY = '--popupWidth';
const NAMES = ['top', 'left', 'width'] as const;
const ENTER_END_EVENTS = ['transitionend', 'animationend'] as const;

type PropertyName = (typeof NAMES)[number];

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

interface Engaged {
  popup: HTMLElement;
  wrapper: Element;
  column: HTMLElement;
  dx: number;
  dy: number;
  width: number;
  signature: string;
  written: Partial<Record<PropertyName, string>>;
  stops: Array<() => void>;
}

const observeWithResizeObserver = (target: Element, run: () => void): (() => void) => {
  const observer = new ResizeObserver(run);
  observer.observe(target);
  return () => observer.disconnect();
};

export class FloatingPopup {
  #frame: FrameTask;
  #unwatch: (() => void) | null = null;
  #engaged: Engaged | null = null;

  /**
   * Pins an open address popup to the window so the sidebar cannot clip it.
   *
   * @param options The document, the root to watch, the popup selector and the column.
   */
  constructor(public readonly options: FloatingPopupOptions) {
    this.#frame = new FrameTask(() => this.#align(), options.timing);
  }

  /**
   * Starts watching the root for a popup.
   */
  public start(): void {
    this.#unwatch ??= (this.options.watch ?? watchSubtree())(this.options.root, () => this.#sync());
  }

  /**
   * Releases the popup and removes every watcher.
   */
  public stop(): void {
    this.#unwatch?.();
    this.#unwatch = null;
    this.#release();
  }

  #sync(): void {
    const found = this.options.root.querySelector<HTMLElement>(this.options.popup);
    if (found === (this.#engaged?.popup ?? null)) {
      return;
    }
    this.#release();
    if (found !== null) {
      this.#engageFound(found);
    }
  }

  #engageFound(popup: HTMLElement): void {
    const wrapper = popup.parentElement;
    const column = this.options.container();
    if (wrapper !== null && column !== null) {
      this.#engage(popup, wrapper, column);
    }
  }

  #engage(popup: HTMLElement, wrapper: Element, column: HTMLElement): void {
    this.#resetScroll(column);
    const engaged: Engaged = { popup, wrapper, column, dx: 0, dy: 0, width: 0, signature: '', written: {}, stops: [] };
    this.#engaged = engaged;
    this.#measure(engaged);
    popup.setAttribute(FLOATING_ATTRIBUTE, '');
    this.#place(engaged);
    this.#listen(engaged);
  }

  #listen(engaged: Engaged): void {
    const request = (): void => this.#frame.request();
    const view = this.options.document.defaultView;
    const observe = this.options.observeResize ?? observeWithResizeObserver;
    engaged.column.addEventListener('scroll', request, { passive: true });
    view?.addEventListener('resize', request);
    const reread = (event: Event): void => {
      if (event.target === engaged.popup) {
        stopRereading();
        this.#rereadAfterEnter(engaged);
      }
    };
    const stopRereading = (): void => ENTER_END_EVENTS.forEach((type) => engaged.popup.removeEventListener(type, reread));
    ENTER_END_EVENTS.forEach((type) => engaged.popup.addEventListener(type, reread));
    engaged.stops.push(
      stopRereading,
      () => engaged.column.removeEventListener('scroll', request),
      () => view?.removeEventListener('resize', request),
      ...[engaged.popup, engaged.wrapper, engaged.column].map((target) => observe(target, request)),
      (this.options.watchAttributes ?? watchSubtree(['class', 'style']))(engaged.popup, request),
    );
  }

  #resetScroll(column: HTMLElement): void {
    if (column.scrollLeft !== 0) {
      column.scrollLeft = 0;
    }
  }

  #measure(engaged: Engaged): void {
    const popupRect = engaged.popup.getBoundingClientRect();
    const wrapperRect = engaged.wrapper.getBoundingClientRect();
    engaged.dx = popupRect.left - wrapperRect.left;
    engaged.dy = popupRect.top - wrapperRect.top;
    engaged.width = popupRect.width;
    engaged.signature = this.#signatureOf(engaged.popup);
  }

  #signatureOf(popup: HTMLElement): string {
    return `${popup.className}|${popup.style.getPropertyValue(WIDTH_PROPERTY)}`;
  }

  #align(): void {
    const engaged = this.#engaged;
    if (engaged === null || isLeaving(engaged.popup)) {
      return;
    }
    this.#resetScroll(engaged.column);
    if (this.#signatureOf(engaged.popup) !== engaged.signature) {
      this.#remeasure(engaged);
    }
    this.#place(engaged);
  }

  #rereadAfterEnter(engaged: Engaged): void {
    if (this.#engaged !== engaged || isLeaving(engaged.popup)) {
      return;
    }
    this.#remeasure(engaged);
    this.#place(engaged);
  }

  #remeasure(engaged: Engaged): void {
    engaged.popup.removeAttribute(FLOATING_ATTRIBUTE);
    this.#measure(engaged);
    engaged.popup.setAttribute(FLOATING_ATTRIBUTE, '');
  }

  #place(engaged: Engaged): void {
    const { clientWidth, clientHeight } = this.options.document.documentElement;
    const wrapperRect = engaged.wrapper.getBoundingClientRect();
    const height = engaged.popup.getBoundingClientRect().height;
    const width = Math.min(engaged.width, clientWidth);
    const left = Math.max(0, Math.min(wrapperRect.left + engaged.dx, clientWidth - width));
    const top = Math.max(0, Math.min(wrapperRect.top + engaged.dy, clientHeight - height));
    this.#write(engaged, { top, left, width });
  }

  #write(engaged: Engaged, values: Record<PropertyName, number>): void {
    for (const name of NAMES) {
      const value = `${values[name]}px`;
      if (engaged.written[name] !== value) {
        engaged.popup.style.setProperty(`${PROPERTY_PREFIX}${name}`, value);
        engaged.written[name] = value;
      }
    }
  }

  #release(): void {
    const engaged = this.#engaged;
    if (engaged === null) {
      return;
    }
    this.#engaged = null;
    this.#frame.cancel();
    engaged.stops.forEach((stop) => stop());
    if (engaged.popup.isConnected) {
      engaged.popup.removeAttribute(FLOATING_ATTRIBUTE);
      NAMES.forEach((name) => engaged.popup.style.removeProperty(`${PROPERTY_PREFIX}${name}`));
    }
  }
}
