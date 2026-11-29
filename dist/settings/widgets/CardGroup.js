const CARD_ATTRIBUTE = "data-vivarcdi-card";
const CHECK_ATTRIBUTE = "data-vivarcdi-check";
const CHECK_MARK = "\u2713";
class CardGroup {
  #buttons = /* @__PURE__ */ new Map();
  #check = null;
  /**
   * Draws one button per card with its preview and name, and a check mark on the chosen card only.
   * A click calls `onChoose`; the check mark moves only when the caller calls `mark`.
   *
   * @param host Element that receives the cards.
   * @param cards The cards, in order.
   * @param chosen The id of the chosen card.
   * @param onChoose Called with the id of the card the user clicked.
   */
  render(host, cards, chosen, onChoose) {
    this.#buttons.clear();
    this.#check = null;
    const buttons = cards.map((card) => {
      const button = this.#draw(host, card);
      button.addEventListener("click", () => onChoose(card.id));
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
  mark(chosen) {
    this.#check?.remove();
    this.#check = null;
    for (const [id, button] of this.#buttons) {
      button.setAttribute("aria-pressed", String(id === chosen));
      if (id === chosen) {
        this.#check = this.#part(button, "span", CHECK_MARK, CHECK_ATTRIBUTE);
        button.append(this.#check);
      }
    }
  }
  #draw(host, card) {
    const button = host.ownerDocument.createElement("button");
    button.setAttribute("type", "button");
    button.setAttribute(CARD_ATTRIBUTE, card.id);
    const preview = this.#part(button, "div", "", "data-vivarcdi-card-preview");
    card.preview(preview);
    button.append(preview, this.#part(button, "span", card.name, "data-vivarcdi-card-name"));
    return button;
  }
  #part(parent, tag, text, mark) {
    const element = parent.ownerDocument.createElement(tag);
    element.textContent = text;
    element.setAttribute(mark, "");
    return element;
  }
}
export {
  CARD_ATTRIBUTE,
  CHECK_ATTRIBUTE,
  CardGroup
};
