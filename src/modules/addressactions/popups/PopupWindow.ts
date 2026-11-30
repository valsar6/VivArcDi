import { watchSubtree } from '../../../core/dom/KeptElement.js';
import type { SubtreeWatcher } from '../../../core/dom/KeptElement.js';
import { FrameTask } from '../../../core/support/FrameTask.js';
import type { FrameTiming } from '../../../core/support/FrameTask.js';
import type { Logger } from '../../../core/support/Logger.js';
import { markPlacement, POPUP_FLIP_ATTRIBUTE, POPUP_SIDE_ATTRIBUTE, POPUP_TALL_ATTRIBUTE } from './PopupMarks.js';
import { PopupCloseButton } from './PopupCloseButton.js';
import type { Side } from './PopupPlacement.js';
import type { PopupWindows } from './PopupWindows.js';

export const POPUP_ATTRIBUTE = 'data-vivarcdi-popup';
export const POPUP_STATE_ATTRIBUTE = 'data-vivarcdi-popup-state';

export { POPUP_FLIP_ATTRIBUTE, POPUP_SIDE_ATTRIBUTE, POPUP_TALL_ATTRIBUTE };

const FLAG_ATTRIBUTES = [POPUP_FLIP_ATTRIBUTE, POPUP_SIDE_ATTRIBUTE, POPUP_TALL_ATTRIBUTE];

export type PopupKind = 'site' | 'extension';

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
  root: Node;
  windows: PopupWindows;
  logger: Logger;
  side: () => Side;
  watch?: SubtreeWatcher;
  watchAttributes?: SubtreeWatcher;
  observeResize?: (target: Element, run: () => void) => () => void;
  timing?: FrameTiming;
}

interface Engaged {
  node: HTMLElement;
  placer: Placer;
  stops: Array<() => void>;
}

const observeWithResizeObserver = (target: Element, run: () => void): (() => void) => {
  const observer = new ResizeObserver(run);
  observer.observe(target);
  return () => observer.disconnect();
};

export abstract class PopupWindow {
  #frame: FrameTask;
  #settle: FrameTask;
  #anchor: HTMLElement | null = null;
  #engaged: Engaged | null = null;
  #stops: Array<() => void> = [];
  #closing = false;
  #closeButton: PopupCloseButton | null = null;

  /**
   * A popup that Vivaldi shows, placed under its button. Subclasses say how to reveal, find, place and dismiss
   * the native popup; this class owns the lifecycle.
   *
   * @param dependencies The document, the root to watch, the mediator, the logger and the frame services.
   */
  constructor(protected readonly dependencies: PopupWindowDependencies) {
    this.#frame = new FrameTask(() => this.#guard(() => this.#replace()), dependencies.timing);
    this.#settle = new FrameTask(() => this.#settleOpen(), dependencies.timing);
  }

  /**
   * @returns Whether the window is open, even before the native popup has appeared.
   */
  public isOpen(): boolean {
    return this.#anchor !== null;
  }

  /**
   * Closes the window when it is open, opens it otherwise.
   *
   * @param anchor The button that was clicked.
   */
  public toggle(anchor: HTMLElement): void {
    if (this.isOpen()) {
      this.close();
    } else {
      this.open(anchor);
    }
  }

  /**
   * Opens the window: closes any other one, reveals the native popup and places it when it appears.
   *
   * @param anchor The button that was clicked.
   */
  public open(anchor: HTMLElement): void {
    if (this.isOpen()) {
      return;
    }
    this.#guard(() => this.#begin(anchor));
  }

  /**
   * Asks Vivaldi to close its popup and releases everything the window added.
   */
  public close(): void {
    if (!this.isOpen() || this.#closing) {
      return;
    }
    this.#closing = true;
    this.#guard(() => this.dismiss());
    this.#closing = false;
    this.#release();
  }

  /**
   * Closes the window and forgets it, at the stop of the module.
   */
  public stop(): void {
    this.close();
  }

  protected abstract get kind(): PopupKind;

  protected abstract reveal(anchor: HTMLElement): void;

  protected abstract find(): HTMLElement | null;

  protected abstract createPlacer(node: HTMLElement, anchor: HTMLElement): Placer;

  protected abstract dismiss(): void;

  #begin(anchor: HTMLElement): void {
    const { windows, document, root, watch = watchSubtree() } = this.dependencies;
    windows.claim(this);
    this.#anchor = anchor;
    this.#closeButton = new PopupCloseButton(document, () => this.close(), POPUP_STATE_ATTRIBUTE);
    document.addEventListener('pointerdown', this.#onPress, true);
    this.#stops.push(
      () => document.removeEventListener('pointerdown', this.#onPress, true),
      watch(root, () => this.#guard(() => this.#sync())),
    );
    this.reveal(anchor);
    this.#sync();
  }

  #sync(): void {
    const anchor = this.#anchor;
    if (anchor === null) {
      return;
    }
    if (this.#engaged === null) {
      this.#engageFound(anchor);
    } else if (!this.#engaged.node.isConnected) {
      this.#release();
    }
  }

  #engageFound(anchor: HTMLElement): void {
    const node = this.find();
    if (node === null) {
      return;
    }
    const placer = this.createPlacer(node, anchor);
    const engaged: Engaged = { node, placer, stops: [] };
    this.#engaged = engaged;
    node.setAttribute(POPUP_ATTRIBUTE, this.kind);
    node.setAttribute(POPUP_STATE_ATTRIBUTE, 'entering');
    this.#placeAndMark(engaged);
    this.#listen(engaged, anchor);
    this.#settle.request();
  }

  #replace(): void {
    if (this.#engaged !== null) {
      this.#placeAndMark(this.#engaged);
    }
  }

  #settleOpen(): void {
    this.#engaged?.node.setAttribute(POPUP_STATE_ATTRIBUTE, 'open');
    this.#closeButton?.settle();
  }

  #placeAndMark(engaged: Engaged): void {
    engaged.placer.place();
    this.#closeButton?.place(engaged.node.getBoundingClientRect());
    markPlacement(engaged.node, engaged.placer.flags?.(), this.dependencies.side());
  }

  #listen(engaged: Engaged, anchor: HTMLElement): void {
    const { document, observeResize = observeWithResizeObserver, watchAttributes = watchSubtree(['class', 'style']) } =
      this.dependencies;
    const request = (): void => this.#frame.request();
    const view = document.defaultView;
    view?.addEventListener('resize', request);
    engaged.stops.push(
      () => view?.removeEventListener('resize', request),
      observeResize(engaged.node, request),
      observeResize(anchor, request),
      watchAttributes(engaged.node, request),
    );
  }

  readonly #onPress = (event: Event): void => {
    const target = event.target as Node | null;
    const inside = (node: Node | null | undefined): boolean => node?.contains(target) === true;
    if (!inside(this.#anchor) && !inside(this.#engaged?.node)) {
      this.close();
    }
  };

  #guard(run: () => void): void {
    try {
      run();
    } catch (error) {
      this.dependencies.logger.error('the popup window failed, the native popup is left as it is', error);
      this.#release();
    }
  }

  #release(): void {
    if (this.#anchor === null) {
      return;
    }
    const engaged = this.#engaged;
    this.#anchor = null;
    this.#engaged = null;
    this.#frame.cancel();
    this.#settle.cancel();
    this.#closeButton?.remove();
    this.#closeButton = null;
    this.#stops.splice(0).forEach((stop) => stop());
    if (engaged !== null) {
      this.#undo(engaged);
    }
    this.dependencies.windows.free(this);
  }

  #undo(engaged: Engaged): void {
    engaged.stops.forEach((stop) => stop());
    try {
      engaged.placer.release();
    } catch (error) {
      this.dependencies.logger.error('the popup window could not release its placer', error);
    }
    engaged.node.removeAttribute(POPUP_ATTRIBUTE);
    engaged.node.removeAttribute(POPUP_STATE_ATTRIBUTE);
    FLAG_ATTRIBUTES.forEach((name) => engaged.node.removeAttribute(name));
  }
}
