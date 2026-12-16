import { isLeaving } from './PopupLeaving.js';

export const APPEARING_CLASS = 'button-popup-appear';
export const APPEARED_CLASS = 'button-popup-appear-done';

/**
 * Tells whether Vivaldi is playing the opening animation of a native popup: it carries the appear class, not
 * yet the class that ends it, and no exit class.
 *
 * @param popup The popup element.
 * @returns True while the popup appears.
 */
export const isAppearing = (popup: Element): boolean =>
  popup.classList.contains(APPEARING_CLASS) && !popup.classList.contains(APPEARED_CLASS) && !isLeaving(popup);
