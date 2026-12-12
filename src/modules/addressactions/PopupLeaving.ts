export const LEAVING_CLASSES = ['button-popup-exit', 'button-popup-exit-active'] as const;

/**
 * Tells whether Vivaldi is playing the exit animation of a native popup.
 *
 * @param popup The popup element.
 * @returns True when the popup carries one of the exit classes.
 */
export const isLeaving = (popup: Element): boolean => LEAVING_CLASSES.some((name) => popup.classList.contains(name));
