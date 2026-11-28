const SEQUENCE = ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'] as const;

const INIT = { bubbles: true, composed: true, cancelable: true, button: 0 };

/**
 * Presses a native button the way a pointer does, for buttons that ignore a plain `click()`.
 *
 * @param element The native button.
 */
export function nativeClick(element: HTMLElement): void {
  for (const type of SEQUENCE) {
    const isPointer = type.startsWith('pointer');
    element.dispatchEvent(isPointer ? new PointerEvent(type, INIT) : new MouseEvent(type, INIT));
  }
}
