const STATUS_ATTRIBUTE = 'data-vivarcdi-status';

export class PanelStatus {
  public readonly element: HTMLElement;

  /**
   * The one line of the panel that says what failed. It is in the page before it has a text, so that
   * screen readers announce the text.
   *
   * @param document The document that creates the line.
   */
  constructor(document: Document) {
    this.element = document.createElement('div');
    this.element.setAttribute(STATUS_ATTRIBUTE, '');
    this.element.setAttribute('role', 'status');
  }

  /**
   * @param text What the user reads, in place of the text before.
   */
  public say(text: string): void {
    this.element.textContent = text;
  }

  /**
   * Empties the line, after an action that worked.
   */
  public clear(): void {
    this.element.textContent = '';
  }
}
