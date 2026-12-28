import { isLeaving } from './PopupLeaving.js';

export const APPEARING_CLASS = 'button-popup-appear';
export const APPEARED_CLASS = 'button-popup-appear-done';

/**
 * Tells whether Vivaldi is playing the opening animation of a native popup: the popup carries the appear
 * class not yet ended, or an animation of the popup is still running (Vivaldi 8.4 animates it without the
 * appear classes).
 *
 * @param popup The popup element.
 * @returns True while the popup appears.
 */
export const isAppearing = (popup: Element): boolean => {
  if (isLeaving(popup)) return false;
  if (popup.classList.contains(APPEARING_CLASS) && !popup.classList.contains(APPEARED_CLASS)) return true;
  const animations = typeof popup.getAnimations === 'function' ? popup.getAnimations() : [];
  return animations.some((animation) => animation.playState === 'running');
};
