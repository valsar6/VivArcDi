import type { NoticeBoard } from '../../../core/dom/Notices.js';
import { watchSubtree } from '../../../core/dom/KeptElement.js';
import type { SubtreeWatcher } from '../../../core/dom/KeptElement.js';
import type { FrameTiming } from '../../../core/support/FrameTask.js';
import type { Logger } from '../../../core/support/Logger.js';
import type { Timers } from '../../../core/support/Timers.js';
import type { Side } from './PopupPlacement.js';
import type { PopupWindows } from './PopupWindows.js';

export type PopupKind = 'site' | 'extension' | 'address' | 'controls';

export interface PlacerFlags {
  flipped: boolean;
  tall: boolean;
}

export interface Placer {
  place(): void;
  release(): void;
  flags?(): PlacerFlags;
}

export interface PopupWindowDependencies {
  document: Document;
  root: Element;
  windows: PopupWindows;
  logger: Logger;
  side: () => Side;
  watch?: SubtreeWatcher;
  watchAttributes?: SubtreeWatcher;
  observeResize?: (target: Element, run: () => void) => () => void;
  timing?: FrameTiming;
  timers?: Timers;
  now?: () => number;
  notices?: Pick<NoticeBoard, 'show'>;
}

export interface Engaged {
  node: HTMLElement;
  placer: Placer;
  stops: Array<() => void>;
}

const observeWithResizeObserver = (target: Element, run: () => void): (() => void) => {
  const observer = new ResizeObserver(run);
  observer.observe(target);
  return () => observer.disconnect();
};

/**
 * Asks for a new placement whenever the window, a scroll, the popup or its button moves.
 *
 * @param engaged The popup being shown; the functions that stop following are added to its stops.
 * @param anchor The button the popup hangs from.
 * @param request What asks for the placement.
 * @param dependencies The document and the observers of the window.
 */
export function followPlacement(
  engaged: Engaged,
  anchor: HTMLElement,
  request: () => void,
  dependencies: PopupWindowDependencies,
): void {
  const { document, observeResize = observeWithResizeObserver, watchAttributes = watchSubtree(['class', 'style']) } =
    dependencies;
  const view = document.defaultView;
  const scrolling = { capture: true, passive: true };
  view?.addEventListener('resize', request);
  document.addEventListener('scroll', request, scrolling);
  engaged.stops.push(
    () => view?.removeEventListener('resize', request),
    () => document.removeEventListener('scroll', request, scrolling),
    observeResize(engaged.node, request),
    observeResize(anchor, request),
    watchAttributes(engaged.node, request),
  );
}
