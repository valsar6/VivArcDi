const BUTTON_NAME_ATTRIBUTE = 'data-name';
const BUTTON_NAMES = ['Back', 'Forward', 'Reload'];

export class NavigationRow {
  /**
   * Vivaldi gives the same class to every row of buttons in the tab bar, the tabs and workspace
   * buttons included. Only the row that holds the three navigation buttons is the navigation row.
   *
   * @param document The window document.
   * @param selector Selector of Vivaldi's button rows.
   * @returns The row that holds the Back, Forward and Reload buttons, or null when there is none.
   */
  public static find(document: Document, selector: string): HTMLElement | null {
    const rows = Array.from(document.querySelectorAll<HTMLElement>(selector));
    return rows.find((row) => NavigationRow.#holds(row)) ?? null;
  }

  static #holds(row: HTMLElement): boolean {
    const buttons = Array.from(row.querySelectorAll<HTMLElement>(`[${BUTTON_NAME_ATTRIBUTE}]`));
    const names = buttons.map((button) => button.getAttribute(BUTTON_NAME_ATTRIBUTE));
    return BUTTON_NAMES.every((name) => names.includes(name));
  }
}
