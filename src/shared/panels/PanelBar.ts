import type { SelectorCatalog } from '../../core/dom/SelectorCatalog.js';

export const PANEL_SELECTOR_NAMES = ['panelAddButton', 'panelAddressField', 'panelAddSubmit', 'webPanelButton', 'panelSwitchButton', 'activePanelButton'] as const;

export interface PanelSelectors {
  addButton: string;
  addressField: string;
  addSubmit: string;
  panelButton: string;
  switchButton: string;
  activeButton: string;
}

export type PanelDocument = Pick<Document, 'querySelector' | 'querySelectorAll' | 'defaultView'>;

export interface WebPanelButton {
  id: string;
  title: string;
  icon: Element | null;
}

const PRESS = ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'] as const;

export class PanelBar {
  #document: PanelDocument;
  #selectors: PanelSelectors;

  /**
   * Vivaldi's panel bar and its form for adding a web panel, the only place that touches their
   * elements. The form is Vivaldi's own: filling it and submitting it makes Vivaldi create the panel.
   *
   * @param document The document of Vivaldi's browser window.
   * @param selectors The selectors of the bar's elements.
   */
  constructor(document: PanelDocument, selectors: PanelSelectors) {
    this.#document = document;
    this.#selectors = selectors;
  }

  /**
   * @param document The document of Vivaldi's browser window.
   * @param catalog The selectors of the running Vivaldi.
   * @returns The bar, or null when the catalog lacks a name it needs.
   */
  public static of(document: PanelDocument, catalog: SelectorCatalog): PanelBar | null {
    if (!PANEL_SELECTOR_NAMES.every((name) => catalog.has(name))) {
      return null;
    }
    return new PanelBar(document, {
      addButton: catalog.get('panelAddButton'),
      addressField: catalog.get('panelAddressField'),
      addSubmit: catalog.get('panelAddSubmit'),
      panelButton: catalog.get('webPanelButton'),
      switchButton: catalog.get('panelSwitchButton'),
      activeButton: catalog.get('activePanelButton'),
    });
  }

  /**
   * @returns Whether the button that opens the form is in the window.
   */
  public get available(): boolean {
    return this.#document.querySelector(this.#selectors.addButton) !== null;
  }

  /**
   * @returns The ids of the web panels that have a button in the bar.
   */
  public panelIds(): string[] {
    return [...this.#document.querySelectorAll(this.#selectors.panelButton)].map((button) => button.getAttribute('data-name') ?? '').filter((id) => id !== '');
  }

  /**
   * @returns The web panels with their names and icons, as the bar holds them.
   */
  public webPanels(): WebPanelButton[] {
    return [...this.#document.querySelectorAll(this.#selectors.panelButton)].flatMap((button) => {
      const id = button.getAttribute('data-name');
      if (id === null || id === '') {
        return [];
      }
      const title = button.getAttribute('aria-label')?.trim() ?? '';
      return [{ id, title, icon: button.querySelector('img.button-icon.favicon') }];
    });
  }

  /**
   * Presses the button that opens the form. Vivaldi's buttons answer the pointer and mouse events of
   * a real click, not a bare `click` event, so all of them are sent.
   *
   * @returns Whether the button was there.
   */
  public openForm(): boolean {
    return this.#click(this.#selectors.addButton);
  }

  /**
   * Types an address into the form, the way a React field notices it: through the native setter,
   * then an `input` event.
   *
   * @param address The address to type.
   * @returns Whether the field was there.
   */
  public fill(address: string): boolean {
    const field = this.#document.querySelector<HTMLInputElement>(this.#selectors.addressField);
    if (field === null) {
      return false;
    }
    Reflect.set(Object.getPrototypeOf(field) as object, 'value', address, field);
    field.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  }

  /**
   * Clicks the button that adds the panel.
   *
   * @returns Whether the button was there.
   */
  public submit(): boolean {
    return this.#click(this.#selectors.addSubmit);
  }

  /**
   * Presses the bar button of a panel, which brings up its side panel or, when it is open, puts it away.
   *
   * @param name The `data-name` of the panel, such as `PanelBookmarks` or `WEBPANEL_<uuid>`.
   * @returns Whether the panel has a button in the bar.
   */
  public show(name: string): boolean {
    const button = this.button(name);
    if (button === null) {
      return false;
    }
    this.#press(button);
    return true;
  }

  /**
   * @param name The `data-name` of a panel.
   * @returns Whether the panel of that name is open.
   */
  public isOpen(name: string): boolean {
    return this.button(name)?.matches(this.#selectors.activeButton) === true;
  }

  /**
   * @param name The `data-name` of a panel.
   * @returns Its button in the bar, or null when the bar has none.
   */
  public button(name: string): HTMLElement | null {
    return [...this.#document.querySelectorAll<HTMLElement>(this.#selectors.switchButton)].find((candidate) => candidate.getAttribute('data-name') === name) ?? null;
  }

  /**
   * @param prefix The start of the `data-name` of the panels, such as `WEBPANEL_`.
   * @returns The names of the panels that have a button starting that way.
   */
  public names(prefix: string): string[] {
    return [...this.#document.querySelectorAll(this.#selectors.switchButton)].flatMap((candidate) => {
      const name = candidate.getAttribute('data-name');
      return name?.startsWith(prefix) === true ? [name] : [];
    });
  }

  #click(selector: string): boolean {
    const element = this.#document.querySelector<HTMLElement>(selector);
    if (element === null) {
      return false;
    }
    this.#press(element);
    return true;
  }

  #press(element: HTMLElement): void {
    const view = this.#document.defaultView;
    const { x, y, width, height } = element.getBoundingClientRect();
    for (const type of PRESS) {
      const Kind = (type.startsWith('pointer') ? view?.PointerEvent : view?.MouseEvent) ?? Event;
      const buttons = type.endsWith('down') ? 1 : 0;
      element.dispatchEvent(new Kind(type, { bubbles: true, cancelable: true, composed: true, view, button: 0, buttons, clientX: x + width / 2, clientY: y + height / 2 }));
    }
  }
}
