export class PanelDom {
  /**
   * @param document The browser window document.
   * @param className The class of the element, for the stylesheet.
   * @param attributes Attributes to set.
   * @returns A new `div`.
   */
  public static box(document: Document, className: string, attributes: Record<string, string> = {}): HTMLElement {
    return PanelDom.#marked(document.createElement('div'), className, attributes);
  }

  /**
   * @param document The browser window document.
   * @param className The class of the element, for the stylesheet.
   * @param label What a screen reader says, also shown as its tooltip.
   * @param run Called on a click.
   * @returns A new button that never submits.
   */
  public static button(document: Document, className: string, label: string, run: () => void): HTMLButtonElement {
    const button = document.createElement('button');
    PanelDom.#marked(button, className, { type: 'button', 'aria-label': label, title: label });
    button.addEventListener('click', run);
    return button;
  }

  static #marked<T extends HTMLElement>(element: T, className: string, attributes: Record<string, string>): T {
    element.className = className;
    Object.entries(attributes).forEach(([name, value]) => element.setAttribute(name, value));
    return element;
  }
}
