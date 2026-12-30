const REASON_ATTRIBUTE = 'data-vivarcdi-reason';

let lines = 0;

/**
 * Writes why a control is off as text near it, and links the two. Controls with the same reason in one
 * container share one line.
 *
 * @param control The control that is off.
 * @param reason Why it is off.
 * @param container What receives the line at its end.
 */
export function showPanelReason(control: HTMLElement, reason: string, container: HTMLElement): void {
  const shown = Array.from(container.querySelectorAll<HTMLElement>(`[${REASON_ATTRIBUTE}]`));
  let line = shown.find((entry) => entry.textContent === reason);
  if (line === undefined) {
    line = container.ownerDocument.createElement('span');
    line.setAttribute(REASON_ATTRIBUTE, '');
    line.setAttribute('id', `vivarcdi-reason-${(lines += 1)}`);
    line.textContent = reason;
    container.append(line);
  }
  control.setAttribute('aria-describedby', line.getAttribute('id') ?? '');
}
