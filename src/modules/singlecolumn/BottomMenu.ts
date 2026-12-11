import { PopupPageFocus } from '../../shared/popups/PopupPageFocus.js';
import type { Timers } from '../../core/support/Timers.js';
import { MenuButton } from './MenuButton.js';

export const MENU_ATTRIBUTE = 'data-vivarcdi-bottom-menu';

export type MenuRow =
  | { kind: 'command'; id: string; label: string; run: () => void; icon?: Element; checked?: boolean; disabledReason?: string }
  | { kind: 'entry'; element: HTMLElement }
  | { kind: 'heading'; label: string };

export interface BottomMenuDependencies {
  readonly document: Document;
  readonly parent: () => Element;
  readonly kind: 'library' | 'new';
  readonly label: string;
  readonly align: 'start' | 'end';
  readonly owns?: (target: EventTarget | null) => boolean;
  readonly onClose?: () => void;
  readonly timers?: Timers;
}

const EDGE_GAP_PX = 4;
const ROW_TAGS = 'button';
const MOVES: Readonly<Record<string, number | 'home' | 'end'>> = { ArrowDown: 1, ArrowUp: -1, Home: 'home', End: 'end' };

export class BottomMenu {
  static #open: BottomMenu | null = null;

  #deps: BottomMenuDependencies;
  #element: HTMLElement | null = null;
  #anchor: HTMLElement | null = null;
  #stops: Array<() => void> = [];

  /**
   * One of the two menus at the bottom of the sidebar. It opens above its button, keeps every row a
   * `button` reachable with the arrows, and closes on Escape, on a press outside, when a page takes
   * the focus and when the other menu opens.
   *
   * @param dependencies Everything it collaborates with.
   */
  constructor(dependencies: BottomMenuDependencies) {
    this.#deps = dependencies;
  }

  /**
   * @returns Whether the menu is on screen.
   */
  public get isOpen(): boolean {
    return this.#element !== null;
  }

  /**
   * Opens the menu above the anchor, closing the other one, and focuses its first row.
   *
   * @param anchor The button the menu belongs to.
   * @param rows The rows, in order.
   */
  public open(anchor: HTMLElement, rows: readonly MenuRow[]): void {
    BottomMenu.#open?.close();
    BottomMenu.#open = this;
    const { document } = this.#deps;
    const element = document.createElement('div');
    element.setAttribute(MENU_ATTRIBUTE, this.#deps.kind);
    element.setAttribute('role', 'menu');
    element.setAttribute('aria-label', this.#deps.label);
    element.append(...rows.map((row) => this.#row(row)));
    this.#deps.parent().append(element);
    this.#element = element;
    this.#anchor = anchor;
    anchor.setAttribute('aria-expanded', 'true');
    this.#place(element, anchor);
    document.addEventListener('keydown', this.#onKey, true);
    document.addEventListener('mousedown', this.#onPress, true);
    this.#stops.push(new PopupPageFocus(document, (target) => this.#owns(target), () => this.close(), this.#deps.timers).start());
    this.#buttons()[0]?.focus();
  }

  /**
   * Closes the menu, if it is open.
   *
   * @param restoreFocus Whether the focus goes back to the anchor; Escape and a choice do, a press
   *   outside and a page that takes the focus do not.
   */
  public close(restoreFocus = false): void {
    const element = this.#element;
    const anchor = this.#anchor;
    if (element === null || anchor === null) {
      return;
    }
    this.#element = null;
    this.#anchor = null;
    this.#stops.reverse().forEach((stop) => stop());
    this.#stops = [];
    this.#deps.document.removeEventListener('keydown', this.#onKey, true);
    this.#deps.document.removeEventListener('mousedown', this.#onPress, true);
    element.remove();
    anchor.setAttribute('aria-expanded', 'false');
    if (BottomMenu.#open === this) {
      BottomMenu.#open = null;
    }
    if (restoreFocus) {
      anchor.focus({ preventScroll: true });
    }
    this.#deps.onClose?.();
  }

  #row(row: MenuRow): HTMLElement {
    if (row.kind === 'heading') {
      const heading = this.#deps.document.createElement('div');
      heading.setAttribute('role', 'presentation');
      heading.textContent = row.label;
      return heading;
    }
    return row.kind === 'entry' ? row.element : this.#command(row);
  }

  #command(row: Extract<MenuRow, { kind: 'command' }>): HTMLElement {
    const choose = (): void => {
      this.close(true);
      row.run();
    };
    return MenuButton.create(this.#deps.document, {
      id: row.id,
      label: row.label,
      run: choose,
      ...(row.icon === undefined ? {} : { icon: row.icon }),
      ...(row.checked === undefined ? {} : { checked: row.checked }),
      ...(row.disabledReason === undefined ? {} : { disabledReason: row.disabledReason }),
    });
  }

  #buttons(): HTMLButtonElement[] {
    return [...(this.#element?.querySelectorAll(ROW_TAGS) ?? [])];
  }

  #place(element: HTMLElement, anchor: HTMLElement): void {
    const { innerWidth = 0, innerHeight = 0 } = this.#deps.document.defaultView ?? {};
    const rect = anchor.getBoundingClientRect();
    const { left, right } = element.getBoundingClientRect();
    const width = right - left;
    const wanted = this.#deps.align === 'start' ? rect.left : rect.right - width;
    const furthest = innerWidth - width - EDGE_GAP_PX;
    element.style.setProperty('bottom', `${innerHeight - rect.bottom + EDGE_GAP_PX}px`);
    element.style.setProperty('max-height', `${Math.max(0, rect.top - 2 * EDGE_GAP_PX)}px`);
    element.style.setProperty('left', `${Math.min(Math.max(EDGE_GAP_PX, wanted), furthest)}px`);
  }

  #owns(target: EventTarget | null): boolean {
    return this.#element?.contains(target as Node | null) === true || this.#anchor?.contains(target as Node | null) === true || this.#deps.owns?.(target) === true;
  }

  readonly #onKey = (event: Event): void => {
    const key = event as KeyboardEvent;
    if (this.#deps.owns?.(key.target ?? null) === true) {
      return;
    }
    if (key.key === 'Escape') {
      key.preventDefault();
      key.stopPropagation();
      this.close(true);
      return;
    }
    const move = MOVES[key.key];
    if (move !== undefined) {
      key.preventDefault();
      this.#move(move);
    }
  };

  #move(move: number | 'home' | 'end'): void {
    const buttons = this.#buttons();
    const current = buttons.indexOf(this.#deps.document.activeElement as HTMLButtonElement);
    const next = move === 'home' ? 0 : move === 'end' ? buttons.length - 1 : current + move;
    buttons[(next + buttons.length) % buttons.length]?.focus();
  }

  readonly #onPress = (event: Event): void => {
    if (!this.#owns(event.target ?? null)) {
      this.close();
    }
  };
}
