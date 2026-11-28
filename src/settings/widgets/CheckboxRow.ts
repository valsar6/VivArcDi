/** What a checkbox row shows and does. */
export interface CheckboxRowOptions {
  readonly label: string;
  readonly explanation: string;
  readonly checked: boolean;
  readonly disabled: boolean;
  readonly onChange: (checked: boolean) => void;
}

export class CheckboxRow {
  #options: CheckboxRowOptions;

  /**
   * A checkbox with its label and a gray explanation below.
   *
   * @param options The texts, the state and what a change does.
   */
  constructor(options: CheckboxRowOptions) {
    this.#options = options;
  }

  /**
   * Draws the row.
   *
   * @param host Element that receives the row.
   * @returns The checkbox, so the caller can set it back when a save fails.
   */
  public render(host: HTMLElement): HTMLInputElement {
    const { label, explanation, checked, disabled, onChange } = this.#options;
    const document = host.ownerDocument;
    const row = document.createElement('label');
    const input = document.createElement('input');
    input.setAttribute('type', 'checkbox');
    input.checked = checked;
    input.disabled = disabled;
    input.addEventListener('change', () => onChange(input.checked));
    const name = document.createElement('span');
    name.textContent = label;
    const note = document.createElement('small');
    note.textContent = explanation;
    row.append(input, name, note);
    host.append(row);
    return input;
  }
}
