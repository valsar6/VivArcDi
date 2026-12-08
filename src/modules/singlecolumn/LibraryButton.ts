import { KeptElement } from '../../core/dom/KeptElement.js';
import type { KeptElementPlacement } from '../../core/dom/KeptElement.js';
import { LibraryIcon } from './LibraryIcon.js';

export const LIBRARY_FOOTER_ATTRIBUTE = 'data-vivarcdi-library-footer';
export const LIBRARY_BUTTON_ATTRIBUTE = 'data-vivarcdi-library';
export const LIBRARY_LABEL = 'Library';

export class LibraryButton {
  #element: HTMLButtonElement;
  #kept: KeptElement;

  /**
   * The button that opens the Library menu: a footer owned by VivArcDi at the end of the tab bar,
   * after the tab list, with the books icon in the place of the Archive icon. It is put back at the
   * end when Vivaldi rebuilds the tab bar.
   *
   * @param document The browser window document.
   * @param containerSelector Selector of the element the footer ends, `#tabs-container`.
   * @param onToggle What a press does, with the button itself as the anchor.
   * @param placement The watched root, and the watcher and frame scheduling replaceable in tests.
   */
  constructor(document: Document, containerSelector: string, onToggle: (anchor: HTMLElement) => void, placement: Omit<KeptElementPlacement, 'parent'>) {
    const footer = document.createElement('div');
    footer.setAttribute(LIBRARY_FOOTER_ATTRIBUTE, '');
    const button = document.createElement('button');
    button.setAttribute('type', 'button');
    button.setAttribute(LIBRARY_BUTTON_ATTRIBUTE, '');
    button.setAttribute('aria-label', LIBRARY_LABEL);
    button.setAttribute('title', LIBRARY_LABEL);
    button.setAttribute('aria-haspopup', 'menu');
    button.setAttribute('aria-expanded', 'false');
    button.append(LibraryIcon.create(document));
    button.addEventListener('click', () => onToggle(button));
    footer.append(button);
    this.#element = button;
    this.#kept = new KeptElement(footer, { ...placement, parent: (): Element | null => document.querySelector(containerSelector) });
  }

  /**
   * @returns The button the menu is anchored to.
   */
  public get element(): HTMLElement {
    return this.#element;
  }

  /**
   * Shows the footer.
   */
  public start(): void {
    this.#kept.start();
  }

  /**
   * Removes the footer.
   */
  public stop(): void {
    this.#kept.stop();
  }
}
