/** What a switch row shows and does. */
export interface SwitchOptions {
  readonly label: string;
  readonly explanation: string;
  readonly checked: boolean;
  readonly disabled?: boolean;
  readonly reason?: string;
  readonly onChange: (checked: boolean) => void;
}

const CHECKED_ATTRIBUTE = 'aria-checked';

export class SwitchRow {
  /**
   * Draws a row with the label and the explanation at the left and a switch at the right. A click on the
   * switch or on the text flips it and reports the new value once; a disabled row ignores both and shows
   * its reason in place of the explanation.
   *
   * @param host Element that receives the row.
   * @param options The texts, the state and what a change does.
   * @returns The switch, so the caller can set it back with `setChecked` when a save fails.
   */
  public static render(host: HTMLElement, options: SwitchOptions): HTMLElement {
    const document = host.ownerDocument;
    const row = SwitchRow.#element(document, 'div', 'vivarcdi-row');
    const text = SwitchRow.#element(document, 'div', 'vivarcdi-row-text');
    const label = SwitchRow.#element(document, 'span', 'label', options.label);
    const note = SwitchRow.#element(document, 'small', 'explanation', options.reason ?? options.explanation);
    const toggle = SwitchRow.#element(document, 'button', 'vivarcdi-switch');
    toggle.setAttribute('type', 'button');
    toggle.setAttribute('role', 'switch');
    toggle.setAttribute(CHECKED_ATTRIBUTE, String(options.checked));
    toggle.toggleAttribute('disabled', options.disabled === true);
    toggle.append(SwitchRow.#element(document, 'span', 'knob'));
    text.append(label, note);
    row.append(text, toggle);
    row.addEventListener('click', () => SwitchRow.#flip(toggle, options));
    host.append(row);
    return toggle;
  }

  /**
   * Sets a switch to a state without reporting it.
   *
   * @param toggle The element returned by `render`.
   * @param checked The state to show.
   */
  public static setChecked(toggle: HTMLElement, checked: boolean): void {
    toggle.setAttribute(CHECKED_ATTRIBUTE, String(checked));
  }

  static #flip(toggle: HTMLElement, options: SwitchOptions): void {
    if (toggle.hasAttribute('disabled')) {
      return;
    }
    const checked = toggle.getAttribute(CHECKED_ATTRIBUTE) !== 'true';
    SwitchRow.setChecked(toggle, checked);
    options.onChange(checked);
  }

  static #element(document: Document, tag: string, className: string, text = ''): HTMLElement {
    const element = document.createElement(tag);
    element.className = className;
    element.textContent = text;
    return element;
  }
}
