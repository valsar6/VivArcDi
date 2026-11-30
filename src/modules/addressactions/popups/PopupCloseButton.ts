export const POPUP_CLOSE_ATTRIBUTE = 'data-vivarcdi-popup-close';

const CLOSE_LABEL = 'Close';
const CLOSE_SIZE = 24;
const CLOSE_INSET = 4;

export interface CornerRect {
  top: number;
  right: number;
}

export class PopupCloseButton {
  readonly #button: HTMLButtonElement;
  readonly #closeHandler: () => void;

  /**
   * The close control of a popup window: a sibling overlay in the browser root, never inside Vivaldi's node.
   *
   * @param document The document that creates the button.
   * @param parent The browser root that receives the button, where the style rule reaches it.
   * @param close Called when the button is pressed, by pointer or by keyboard.
   * @param stateAttribute The attribute that carries the animation state, shared with the popup node.
   */
  constructor(
    document: Document,
    parent: Element,
    close: () => void,
    private readonly stateAttribute: string,
  ) {
    const button = document.createElement('button');
    button.setAttribute('type', 'button');
    button.setAttribute('aria-label', CLOSE_LABEL);
    button.setAttribute(POPUP_CLOSE_ATTRIBUTE, '');
    button.setAttribute(stateAttribute, 'entering');
    button.addEventListener('click', close);
    parent.append(button);
    this.#button = button;
    this.#closeHandler = close;
  }

  /**
   * Puts the button at the top right corner of the placed popup.
   *
   * @param rect The rectangle of the popup after its placement.
   */
  public place(rect: CornerRect): void {
    this.#button.style.setProperty('top', `${rect.top + CLOSE_INSET}px`);
    this.#button.style.setProperty('left', `${rect.right - CLOSE_SIZE - CLOSE_INSET}px`);
  }

  /**
   * Shows the button, with the same animation rule as the popup.
   */
  public settle(): void {
    this.#button.setAttribute(this.stateAttribute, 'open');
  }

  /**
   * Removes the button and its listener.
   */
  public remove(): void {
    this.#button.removeEventListener('click', this.#closeHandler);
    this.#button.remove();
  }
}
