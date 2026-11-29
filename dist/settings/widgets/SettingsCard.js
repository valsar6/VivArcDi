const SETTINGS_CARD_ATTRIBUTE = "data-vivarcdi-settings-card";
class SettingsCard {
  /**
   * Draws one rounded card holding the rows. The hairline between two rows is drawn by the stylesheet,
   * so the widget adds no separator element and none follows the last row.
   *
   * @param host Element that receives the card.
   * @param rows The rows, in order.
   * @returns The card.
   */
  static render(host, rows) {
    const card = host.ownerDocument.createElement("div");
    card.setAttribute(SETTINGS_CARD_ATTRIBUTE, "");
    card.append(...rows);
    host.append(card);
    return card;
  }
}
export {
  SETTINGS_CARD_ATTRIBUTE,
  SettingsCard
};
