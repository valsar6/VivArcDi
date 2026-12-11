import type { Driver } from '../../../scripts/live/Driver.js';
import { COPY_BUTTON, GROUP, TAB_BAR_FIELD, waitForButtons, withAddressInTabBar } from './addressActions.js';
import { TOLERANCE } from './column.js';
import { atPosition, EXTENSION_SHORTCUT, NO_FIXTURE, SITE_SHORTCUT } from './popupWindows.js';
import { withPinnedFixture } from './siteControls.js';

export const HORIZONTAL_POSITIONS: readonly string[] = ['top', 'bottom'];

export const ADDRESS_BUTTONS: ReadonlyArray<readonly [name: string, css: string]> = [
  ['copy link button', `${TAB_BAR_FIELD} ${GROUP} ${COPY_BUTTON}`],
  ['extension shortcut', EXTENSION_SHORTCUT],
  ['site controls button', SITE_SHORTCUT],
];

export interface ButtonReading {
  name: string;
  box: boolean;
  inside: boolean;
  hit: boolean;
  button: string;
  field: string;
}

const READ_BUTTONS = `(() => {
  const text = (rect) => Math.round(rect.left) + ',' + Math.round(rect.top) + ' ' + Math.round(rect.width) + 'x' + Math.round(rect.height);
  const field = document.querySelector(${JSON.stringify(TAB_BAR_FIELD)});
  const outer = field ? field.getBoundingClientRect() : null;
  const within = (rect) => outer !== null && rect.left >= outer.left - ${TOLERANCE} && rect.right <= outer.right + ${TOLERANCE}
    && rect.top >= outer.top - ${TOLERANCE} && rect.bottom <= outer.bottom + ${TOLERANCE};
  return ${JSON.stringify(ADDRESS_BUTTONS)}.map(([name, css]) => {
    const element = document.querySelector(css);
    const rect = element && element.getClientRects().length > 0 ? element.getBoundingClientRect() : null;
    const hit = rect !== null && document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2)?.closest(css) === element;
    return { name, box: rect !== null, inside: rect !== null && within(rect), hit,
      button: rect ? text(rect) : 'none', field: outer ? text(outer) : 'none' };
  });
})()`;

async function waitForAllButtons(driver: Driver): Promise<void> {
  await waitForButtons(driver, 'the address buttons cannot be read');
  await driver.waitForElement(EXTENSION_SHORTCUT).catch(() => Promise.reject(new Error(NO_FIXTURE)));
}

/**
 * Puts the address field in the tab bar and pins the fixture extension, then runs the check with the tab bar at
 * the top and at the bottom; the toolbars, the pins and the position preference are put back.
 *
 * @param driver The lab driver.
 * @param check What to look at; it receives the position.
 * @throws {Error} With the position in front of the message, or when the fixture extension is missing.
 */
export async function inHorizontalBars(driver: Driver, check: (position: string) => Promise<void>): Promise<void> {
  await withAddressInTabBar(driver, async () => {
    await withPinnedFixture(driver, async () => {
      for (const position of HORIZONTAL_POSITIONS) {
        await atPosition(driver, position, async () => {
          await waitForAllButtons(driver);
          await check(position);
        });
      }
    });
  });
}

/**
 * @param driver The lab driver.
 * @returns For each address button, in the 078 order: whether it has a box, lies inside the field and is what
 *   `elementFromPoint` finds at its centre, with its rect and that of the field as text.
 */
export async function readButtons(driver: Driver): Promise<ButtonReading[]> {
  return driver.evaluate<ButtonReading[]>(READ_BUTTONS);
}

/**
 * @param readings What {@link readButtons} returned.
 * @returns One message for each button that has no box, lies outside the field or is covered at its centre.
 */
export function buttonProblems(readings: ButtonReading[]): string[] {
  return readings.flatMap(({ name, box, inside, hit, button, field }) => {
    if (!box) {
      return [`the ${name} has no box`];
    }
    const problems: string[] = [];
    if (!inside) {
      problems.push(`the ${name} ${button} lies outside the field ${field}`);
    }
    if (!hit) {
      problems.push(`the ${name} ${button} is not what a click at its centre reaches`);
    }
    return problems;
  });
}
