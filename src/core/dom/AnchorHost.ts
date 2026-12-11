export const ANCHOR_ATTRIBUTE = 'data-vivarcdi-anchor';

export class AnchorHost {
  #document: Document;
  #mark: string;
  #element: HTMLElement | null = null;

  /**
   * One element of the tab bar column that holds VivArcDi's own sections, marked with
   * `ANCHOR_ATTRIBUTE`.
   *
   * @param document The browser window document.
   * @param mark The value of the mark: empty for the host above the tab list, `top` for the one above it.
   */
  constructor(document: Document, mark: string) {
    this.#document = document;
    this.#mark = mark;
  }

  /**
   * Puts the host right before `next` with the elements in order, moving only what is out of place.
   *
   * @param elements The sections to hold, in order.
   * @param next The element the host goes before.
   * @returns The host.
   */
  public show(elements: HTMLElement[], next: HTMLElement): HTMLElement {
    const host = this.#element ?? this.#document.createElement('div');
    if (host.getAttribute(ANCHOR_ATTRIBUTE) !== this.#mark) {
      host.setAttribute(ANCHOR_ATTRIBUTE, this.#mark);
    }
    if (host.nextElementSibling !== next || host.parentElement !== next.parentElement) {
      next.before(host);
    }
    if (elements.some((element, position) => host.children[position] !== element)) {
      host.append(...elements);
    }
    this.#element = host;
    return host;
  }

  /**
   * Takes the host out of the document.
   */
  public remove(): void {
    this.#element?.remove();
  }
}
