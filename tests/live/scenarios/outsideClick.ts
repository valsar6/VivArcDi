import type { Driver, Point } from '../../../scripts/live/Driver.js';

export interface ClearPoint extends Point {
  hit: string;
}

const SCAN_STEP = 10;
const EDGE = 4;
const CONTROLS = 'button, input, select, textarea, a, [role="button"], [role="link"], .tab-wrapper, webview';
const NO_POINT = 'no clear point outside the popup';

/**
 * @param areaCss Selector of the region searched first, the tab strip.
 * @param popupCss Selector of the open popup, which the point must stay out of.
 * @returns Source of a script returning the first chrome point outside the popup, first in the area and then in
 *   the rest of the window, walking rows and columns by 10 px. A point over a control, a tab or the page
 *   webview is skipped; the point reads { x: -1, y: -1, hit } when there is none.
 */
export function clearPointSource(areaCss: string, popupCss: string): string {
  return `(() => {
    const popup = document.querySelector(${JSON.stringify(popupCss)})?.getBoundingClientRect();
    const area = document.querySelector(${JSON.stringify(areaCss)})?.getBoundingClientRect();
    if (!popup || !area) return { x: -1, y: -1, hit: 'the popup or the tab strip is missing' };
    const clear = (x, y) => x < popup.left - ${EDGE} || x > popup.right + ${EDGE} || y < popup.top - ${EDGE} || y > popup.bottom + ${EDGE};
    const name = (element) => element.tagName.toLowerCase()
      + (element.id ? '#' + element.id : '')
      + (typeof element.className === 'string' && element.className ? '.' + element.className.split(' ').slice(0, 2).join('.') : '');
    const usable = (x, y) => {
      if (!clear(x, y)) return null;
      const hit = document.elementFromPoint(x, y);
      if (!hit || !hit.closest('#browser') || hit.closest(${JSON.stringify(CONTROLS)})) return null;
      return hit;
    };
    const scan = (box) => {
      for (let y = box.top + ${EDGE}; y <= box.bottom - ${EDGE}; y += ${SCAN_STEP}) {
        for (let x = box.left + ${EDGE}; x <= box.right - ${EDGE}; x += ${SCAN_STEP}) {
          const hit = usable(x, y);
          if (hit) return { x: Math.round(x), y: Math.round(y), hit: name(hit) };
        }
      }
      return null;
    };
    return scan(area) ?? scan({ left: 0, top: 0, right: innerWidth, bottom: innerHeight }) ?? { x: -1, y: -1, hit: ${JSON.stringify(NO_POINT)} };
  })()`;
}

/**
 * Clicks a point of Vivaldi's chrome outside the open popup, as a person dismissing it would: first in the tab
 * strip, then anywhere in the window that is not the popup, a control, a tab or the page webview.
 *
 * @param driver The lab driver.
 * @param popupCss Selector of the open popup.
 * @throws {Error} When no such point is in the window.
 */
export async function clickOutsidePopup(driver: Driver, popupCss: string): Promise<void> {
  const point = await driver.evaluate<ClearPoint>(clearPointSource(driver.selector('tabStrip'), popupCss));
  if (point.x < 0) {
    throw new Error(`the lab found ${point.hit} to click`);
  }
  await driver.clickAt({ x: point.x, y: point.y });
}
