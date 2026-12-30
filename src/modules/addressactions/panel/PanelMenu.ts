import { PanelIcons } from './PanelIcons.js';
import { menuPlace } from './PanelMenuPlace.js';
import { showPanelReason } from './PanelReason.js';
import { PANEL_TEXTS } from './PanelTexts.js';

const MENU_ATTRIBUTE = 'data-vivarcdi-panel-menu';
const TITLE_ATTRIBUTE = 'data-vivarcdi-menu-title';
const ITEM_ATTRIBUTE = 'data-vivarcdi-item';
const DISABLED_ATTRIBUTE = 'aria-disabled';
const EXPANDED_ATTRIBUTE = 'aria-expanded';

const MENU_NAMES = { share: PANEL_TEXTS.share, more: PANEL_TEXTS.more } as const;

export interface PanelMenuItem {
  id: string;
  label: string;
  run: () => void;
  disabledReason?: string;
}

export type PanelMenuRequest = {
  /** The control that opens the menu; it carries `aria-expanded`. */
  opener: HTMLElement;
  /** The section that receives the box at its end. */
  within: HTMLElement;
  items: readonly PanelMenuItem[];
} & ({ kind: 'extension'; title: string } | { kind: 'share' | 'more' });

interface OpenMenu {
  box: HTMLElement;
  opener: HTMLElement;
}

/**
 * Turns a control of the panel off, or on again. An off control stays focusable so that its reason can be
 * read.
 *
 * @param button The control.
 * @param reason Why it is off, shown as its tooltip; null turns it on and removes the tooltip.
 */
export function setPanelDisabled(button: HTMLElement, reason: string | null): void {
  if (reason === null) {
    button.removeAttribute(DISABLED_ATTRIBUTE);
    button.removeAttribute('title');
  } else {
    button.setAttribute(DISABLED_ATTRIBUTE, 'true');
    button.setAttribute('title', reason);
  }
}

/**
 * Creates a control of the panel: a `button` with a name, whose click is ignored while it is off. Enter and
 * Space come from the element.
 *
 * @param document The document that creates the button.
 * @param label The `aria-label`.
 * @param activate What a click does.
 * @returns The button, with no content.
 */
export function panelButton(document: Document, label: string, activate: () => void): HTMLButtonElement {
  const button = document.createElement('button');
  button.setAttribute('type', 'button');
  button.setAttribute('aria-label', label);
  button.addEventListener('click', () => {
    if (button.getAttribute(DISABLED_ATTRIBUTE) !== 'true') activate();
  });
  return button;
}

export class PanelMenu {
  #document: Document;
  #panel: HTMLElement;
  #open: OpenMenu | null = null;

  /**
   * The menu of the panel: a box of buttons, one open at a time. The menu of an extension lies over the
   * panel by its tile and takes the focus; the others are inline, at the end of their section. An item does
   * not close it: what the item runs decides.
   *
   * @param document The document that creates the box.
   * @param panel The panel, in whose coordinates the menu of an extension is placed.
   */
  constructor(document: Document, panel: HTMLElement) {
    this.#document = document;
    this.#panel = panel;
  }

  /**
   * Closes the menu of this opener when it is open, shows it otherwise.
   *
   * @param request What to show and where.
   */
  public toggle(request: PanelMenuRequest): void {
    if (this.#open?.opener === request.opener) {
      this.close();
    } else {
      this.show(request);
    }
  }

  /**
   * Shows a menu in place of the open one; also draws the open one again after its state changed. A focused
   * item hands the focus to the item at the same place.
   *
   * @param request What to show and where.
   */
  public show(request: PanelMenuRequest): void {
    const focused = this.#focusedItem();
    this.close();
    const box = this.#box(request);
    const items = request.items.map((item) => this.#item(item));
    box.append(...items);
    request.within.append(box);
    request.opener.setAttribute(EXPANDED_ATTRIBUTE, 'true');
    this.#open = { box, opener: request.opener };
    if (request.kind === 'extension') this.#place(box, request.opener);
    const first = request.kind === 'extension' ? Math.max(focused, 0) : focused;
    items[Math.min(first, items.length - 1)]?.focus();
  }

  /**
   * Removes the open menu, when there is one.
   */
  public close(): void {
    this.#open?.box.remove();
    this.#open?.opener.setAttribute(EXPANDED_ATTRIBUTE, 'false');
    this.#open = null;
  }

  /**
   * Closes the open menu and gives the focus back to the control that opened it.
   *
   * @returns Whether a menu was open.
   */
  public dismiss(): boolean {
    const opener = this.#open?.opener;
    this.close();
    opener?.focus();
    return opener !== undefined;
  }

  #place(box: HTMLElement, opener: HTMLElement): void {
    const panel = this.#panel;
    const frame = panel.getBoundingClientRect();
    const tile = opener.getBoundingClientRect();
    const size = box.getBoundingClientRect();
    const down = panel.scrollTop - frame.top - panel.clientTop;
    const { top, left } = menuPlace({
      panel: { scrollTop: panel.scrollTop, height: panel.clientHeight, width: panel.clientWidth },
      tile: { top: tile.top + down, bottom: tile.bottom + down, left: tile.left - frame.left - panel.clientLeft },
      menu: { width: size.right - size.left, height: size.bottom - size.top },
    });
    box.style.setProperty('top', `${top}px`);
    box.style.setProperty('left', `${left}px`);
  }

  #focusedItem(): number {
    const items = Array.from(this.#open?.box.querySelectorAll(`[${ITEM_ATTRIBUTE}]`) ?? []);
    const active = this.#document.activeElement;
    return active === null ? -1 : items.indexOf(active);
  }

  #box(request: PanelMenuRequest): HTMLElement {
    const box = this.#document.createElement('div');
    box.setAttribute(MENU_ATTRIBUTE, request.kind);
    box.setAttribute('role', 'menu');
    box.setAttribute('aria-label', request.kind === 'extension' ? request.title : MENU_NAMES[request.kind]);
    if (request.kind === 'extension') {
      const title = this.#document.createElement('div');
      title.setAttribute(TITLE_ATTRIBUTE, '');
      title.textContent = request.title;
      box.append(title);
    }
    return box;
  }

  #item({ id, label, run, disabledReason }: PanelMenuItem): HTMLElement {
    const button = panelButton(this.#document, label, run);
    button.setAttribute('role', 'menuitem');
    button.setAttribute(ITEM_ATTRIBUTE, id);
    button.innerHTML = PanelIcons.items[id] ?? '';
    const name = this.#document.createElement('span');
    name.textContent = label;
    button.append(name);
    setPanelDisabled(button, disabledReason ?? null);
    if (disabledReason !== undefined) showPanelReason(button, disabledReason, button);
    return button;
  }
}
