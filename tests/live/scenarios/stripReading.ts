import { STRIP_OVERFLOW_PROPERTY } from '../../../src/modules/columnscroll/StripOverflow.js';
import type { Driver } from '../../../scripts/live/Driver.js';
import { rectOf } from './addressPopups.js';
import type { Rect } from './addressPopups.js';
import { TOLERANCE } from './column.js';

export interface StripReading {
  strip: Rect;
  overflow: number | null;
}

const EDGES: Array<keyof Rect> = ['left', 'top', 'right', 'bottom'];
const UNSET = 'unset';

/**
 * @param driver The lab driver.
 * @returns The rectangle of the tab strip and the strip overflow the payload gives the tab list column, null when it is not set.
 */
export async function stripReading(driver: Driver): Promise<StripReading> {
  const strip = await rectOf(driver, driver.selector('tabStrip'));
  const overflow = await driver.evaluate<number | null>(`(() => {
    const column = document.querySelector(${JSON.stringify(driver.selector('tabsContainer'))});
    const value = column ? parseFloat(getComputedStyle(column).getPropertyValue(${JSON.stringify(STRIP_OVERFLOW_PROPERTY)})) : NaN;
    return Number.isNaN(value) ? null : value;
  })()`);
  return { strip, overflow };
}

function describeOverflow(value: number | null): string {
  return value === null ? UNSET : String(value);
}

/**
 * @param reference The reading taken at the start of the scenario.
 * @param now The reading to compare.
 * @returns One line for the edges of the strip that changed and one for the overflow, each with both numbers;
 *   empty when they are equal within the tolerance.
 */
export function stripDiffers(reference: StripReading, now: StripReading): string[] {
  const moved = EDGES.filter((edge) => Math.abs(reference.strip[edge] - now.strip[edge]) > TOLERANCE);
  const edges = moved.map((edge) => `the strip ${edge} was ${reference.strip[edge]} and is ${now.strip[edge]}`);
  const before = reference.overflow;
  const after = now.overflow;
  const changed = before === null || after === null ? before !== after : Math.abs(before - after) > TOLERANCE;
  const overflow = changed ? [`${STRIP_OVERFLOW_PROPERTY} was ${describeOverflow(before)} and is ${describeOverflow(after)}`] : [];
  return [...(edges.length > 0 ? [edges.join(', ')] : []), ...overflow];
}
