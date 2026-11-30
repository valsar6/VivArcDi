import type { PlacerFlags } from './PopupWindow.js';
import type { Side } from './PopupPlacement.js';

export const POPUP_FLIP_ATTRIBUTE = 'data-vivarcdi-popup-flip';
export const POPUP_SIDE_ATTRIBUTE = 'data-vivarcdi-popup-side';
export const POPUP_TALL_ATTRIBUTE = 'data-vivarcdi-popup-tall';

/**
 * Writes the flags of a placement on the popup node, for the animation rule.
 *
 * @param node The native popup node.
 * @param flags What the placer reported, if it reports.
 * @param side The side of the sidebar.
 */
export function markPlacement(node: HTMLElement, flags: PlacerFlags | undefined, side: Side): void {
  node.toggleAttribute(POPUP_FLIP_ATTRIBUTE, flags?.flipped === true);
  node.toggleAttribute(POPUP_TALL_ATTRIBUTE, flags?.tall === true);
  if (side === 'end') {
    node.setAttribute(POPUP_SIDE_ATTRIBUTE, 'end');
  } else {
    node.removeAttribute(POPUP_SIDE_ATTRIBUTE);
  }
}
