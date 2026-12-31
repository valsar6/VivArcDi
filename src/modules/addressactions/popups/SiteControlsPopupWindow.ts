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
  /** Closes a box open inside the panel; false when there is none. */
  dismissInner(): boolean;
  /** Gives the focus to the first control. */
  focusFirst(): void;
  /** Gives the focus to the panel itself, so that its keys work and no control is ringed. */
  focusPanel(): void;
}

export interface SiteControlsWindowParts {
  /** Builds the panel of one opening, with the way to close it and the button that opened it. */
  create: (close: () => void, anchor: HTMLElement) => PanelView;
  /** Listens to the change of the active tab of this window; returns the way to stop. */
  onTabActivated: (listener: () => void) => () => void;
}

interface FocusTarget {
  readonly isConnected: boolean;
  focus(options?: FocusOptions): void;
}

export class SiteControlsPopupWindow extends PopupWindow {
  #parts: SiteControlsWindowParts;
  #view: PanelView | null = null;
  #button: HTMLElement | null = null;
  #stopTabs: (() => void) | null = null;
  #byKeyboard = false;
  #dismissed = false;
  #focusAfterPage: FocusTarget | null = null;

  /**
   * The site controls panel: the popup window whose node is our own. The focus goes back to the button
   * only when the keyboard opened the panel and Escape or the button closes it; after a pointer opening no
   * focus is left on the button, which would keep a narrow bar expanded.
   *
   * @param dependencies What every popup window needs.
   * @param parts How to build the panel and how to follow the active tab.
   */
  constructor(dependencies: PopupWindowDependencies, parts: SiteControlsWindowParts) {
    super(dependencies);
    this.#parts = parts;
  }

  /**
   * Closes the panel when it is open, opens it otherwise.
   *
   * @param anchor The Site controls button.
   * @param byKeyboard True when the keyboard activated the button.
   */
  public override toggle(anchor: HTMLElement, byKeyboard = false): void {
    if (this.isOpen()) {
      this.#dismissed = true;
    } else {
      this.#byKeyboard = byKeyboard;
    }
    super.toggle(anchor);
  }

  /**
   * Opens the panel and gives the focus to its first control after a keyboard activation, to the panel
   * itself otherwise.
   *
   * @param anchor The Site controls button.
   */
  public override open(anchor: HTMLElement): void {
    if (this.isOpen()) return;
    super.open(anchor);
    if (this.#byKeyboard) {
      this.#view?.focusFirst();
    } else {
      this.#view?.focusPanel();
    }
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

  protected override onPageFocus(): void {
    const focused = this.#focusAfterPage;
    if (focused !== null && focused.isConnected) {
      this.#focusAfterPage = null;
      focused.focus({ preventScroll: true });
      return;
    }
    super.onPageFocus();
  }

  protected override releaseContent(): void {
    const view = this.#view;
    const button = this.#button;
    const byKeyboard = this.#byKeyboard;
    const dismissed = this.#dismissed;
    this.#view = null;
    this.#button = null;
    this.#byKeyboard = false;
    this.#dismissed = false;
    this.#focusAfterPage = null;
    this.dependencies.document.removeEventListener('keydown', this.#onKeydown, true);
    this.#stopTabs?.();
    this.#stopTabs = null;
    view?.stop();
    view?.element.remove();
    if (button !== null) this.#settleFocus(button, byKeyboard, dismissed);
  }

  #settleFocus(button: HTMLElement, byKeyboard: boolean, dismissed: boolean): void {
    if (!byKeyboard) {
      if (this.dependencies.document.activeElement === button) button.blur();
    } else if (dismissed && button.isConnected) {
      button.focus({ preventScroll: true });
    }
  }

  #closeFrom(view: PanelView): void {
    if (this.#view === view) this.close();
  }

  #rememberInnerFocus(): void {
    const focused = this.dependencies.document.activeElement;
    const body = this.dependencies.document.body;
    this.#focusAfterPage = focused !== null && focused !== body ? (focused as unknown as FocusTarget) : null;
  }

  readonly #onKeydown = (event: Event): void => {
    if ((event as KeyboardEvent).key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    if (this.#view?.dismissInner() === true) {
      this.#rememberInnerFocus();
      return;
    }
    this.#dismissed = true;
    this.close();
  };
}
