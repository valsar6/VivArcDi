export const CARD_ATTRIBUTE = 'data-vivarcdi-card';
export const CHECK_ATTRIBUTE = 'data-vivarcdi-check';

const CHECK_MARK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5 6.5 12 13 4.5"/></svg>';

/** One choice of a card group: a preview drawn by the section, and a name below it. */
export interface Card {
  readonly id: string;
  readonly name: string;
  readonly preview: (host: HTMLElement) => void;
}

export class CardGroup {
  #buttons = new Map<string, HTMLElement>();
  #check: HTMLElement | null = null;

  /**
   * Draws one button per card with its preview and name, and a check mark before the name of the chosen card only.
   * A click calls `onChoose`; the check mark moves only when the caller calls `mark`.
   *
   * @param host Element that receives the cards.
   * @param cards The cards, in order.
   * @param chosen The id of the chosen card.
   * @param onChoose Called with the id of the card the user clicked.
   */
  public render(host: HTMLElement, cards: readonly Card[], chosen: string, onChoose: (id: string) => void): void {
    this.#buttons.clear();
    this.#check = null;
    const buttons = cards.map((card) => {
      const button = this.#draw(host, card);
      button.addEventListener('click', () => onChoose(card.id));
      this.#buttons.set(card.id, button);
      return button;
    });
    host.replaceChildren(...buttons);
    this.mark(chosen);
  }

  /**
   * Puts the check mark on one card and takes it off the others.
   *
   * @param chosen The id of the card to mark.
   */
  public mark(chosen: string): void {
    this.#check?.remove();
    this.#check = null;
    for (const [id, button] of this.#buttons) {
      button.setAttribute('aria-pressed', String(id === chosen));
      if (id === chosen) {
        this.#check = this.#part(button, 'span', '', CHECK_ATTRIBUTE);
        this.#check.innerHTML = CHECK_MARK;
        Array.from(button.children).at(-1)?.before(this.#check);
      }
    }
  }

  #draw(host: HTMLElement, card: Card): HTMLElement {
    const button = host.ownerDocument.createElement('button');
    button.setAttribute('type', 'button');
    button.setAttribute(CARD_ATTRIBUTE, card.id);
    const preview = this.#part(button, 'div', '', 'data-vivarcdi-card-preview');
    card.preview(preview);
    button.append(preview, this.#part(button, 'span', card.name, 'data-vivarcdi-card-name'));
    return button;
  }

  #part(parent: HTMLElement, tag: string, text: string, mark: string): HTMLElement {
    const element = parent.ownerDocument.createElement(tag);
    element.textContent = text;
    element.setAttribute(mark, '');
    return element;
  }
}
