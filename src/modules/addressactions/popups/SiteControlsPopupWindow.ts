import { PopupWindow } from './PopupWindow.js';
import type { Placer, PopupKind, PopupWindowDependencies } from './PopupWindow.js';
import { SiteControlsPlacer } from './SiteControlsPlacer.js';

export interface PanelView {
  /** The node of the panel, not yet in the document when the view is created. */
  readonly element: HTMLElement;
  /** Fills the panel, once it is in the document. */
  start(): void;
  /** Releases what `start` added outside the node. */
  stop(): void;
  /** Gives the focus to the first control. */
  focusFirst(): void;
}

export interface SiteControlsWindowParts {
  /** Builds the panel of one opening, with the way to close it and the button that opened it. */
  create: (close: () => void, anchor: HTMLElement) => PanelView;
  /** Listens to the change of the active tab of this window; returns the way to stop. */
  onTabActivated: (listener: () => void) => () => void;
}

export class SiteControlsPopupWindow extends PopupWindow {
  #parts: SiteControlsWindowParts;
  #view: PanelView | null = null;
  #button: HTMLElement | null = null;
  #stopTabs: (() => void) | null = null;
  #returnsFocus = false;

  /**
   * The site controls panel: the popup window whose node is our own. The focus goes back to the button
   * only when Escape or the button closes it.
   *
   * @param dependencies What every popup window needs.
   * @param parts How to build the panel and how to follow the active tab.
   */
  constructor(dependencies: PopupWindowDependencies, parts: SiteControlsWindowParts) {
    super(dependencies);
    this.#parts = parts;
  }

  /**
   * Closes the panel and returns the focus when it is open, opens it otherwise.
   *
   * @param anchor The Site controls button.
   */
  public override toggle(anchor: HTMLElement): void {
    this.#returnsFocus = this.isOpen();
    super.toggle(anchor);
  }

  /**
   * Opens the panel and gives the focus to its first control.
   *
   * @param anchor The Site controls button.
   */
  public override open(anchor: HTMLElement): void {
    if (this.isOpen()) return;
    super.open(anchor);
    this.#view?.focusFirst();
  }

  protected override get kind(): PopupKind {
    return 'controls';
  }

  protected override get closeControl(): boolean {
    return false;
  }

  protected override reveal(anchor: HTMLElement): void {
    const view = this.#parts.create(() => this.#closeFrom(view), anchor);
    this.#view = view;
    this.#button = anchor;
    this.dependencies.root.append(view.element);
    this.dependencies.document.addEventListener('keydown', this.#onKeydown, true);
    this.#stopTabs = this.#parts.onTabActivated(() => this.close());
    view.start();
  }

  protected override find(): HTMLElement | null {
    const element = this.#view?.element;
    return element?.isConnected === true ? element : null;
  }

  protected override createPlacer(node: HTMLElement, anchor: HTMLElement): Placer {
    const { document, side } = this.dependencies;
    return new SiteControlsPlacer(node, anchor, document, side);
  }

  protected override dismiss(): void {
    this.#view?.element.remove();
  }

  protected override releaseContent(): void {
    const view = this.#view;
    const button = this.#returnsFocus ? this.#button : null;
    this.#view = null;
    this.#button = null;
    this.#returnsFocus = false;
    this.dependencies.document.removeEventListener('keydown', this.#onKeydown, true);
    this.#stopTabs?.();
    this.#stopTabs = null;
    view?.stop();
    view?.element.remove();
    if (button?.isConnected === true) button.focus();
  }

  #closeFrom(view: PanelView): void {
    if (this.#view === view) this.close();
  }

  readonly #onKeydown = (event: Event): void => {
    if ((event as KeyboardEvent).key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    this.#returnsFocus = true;
    this.close();
  };
}
