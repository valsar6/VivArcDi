import type { NoticeBoard } from '../../../core/dom/Notices.js';
import type { SubtreeWatcher } from '../../../core/dom/KeptElement.js';
import type { FrameTiming } from '../../../core/support/FrameTask.js';
import type { Logger } from '../../../core/support/Logger.js';
import type { Timers } from '../../../core/support/Timers.js';
import type { Side } from './PopupPlacement.js';
import type { PopupWindows } from './PopupWindows.js';

export type PopupKind = 'site' | 'extension' | 'address';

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
  notices?: Pick<NoticeBoard, 'show'>;
}

export interface Engaged {
  node: HTMLElement;
  placer: Placer;
  stops: Array<() => void>;
}

export const observeWithResizeObserver = (target: Element, run: () => void): (() => void) => {
  const observer = new ResizeObserver(run);
  observer.observe(target);
  return () => observer.disconnect();
};
