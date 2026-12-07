import { STRIP_OVERFLOW_PROPERTY } from '../../../src/modules/columnscroll/StripOverflow.js';
import { setTimeout as sleep } from 'node:timers/promises';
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

export const SETTLE_MINIMUM_MS = 3000;
export const SETTLE_INTERVAL_MS = 1000;
export const SETTLE_LIMIT_MS = 5000;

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

export interface StripSample extends StripReading {
  maxHeight: number | null;
}

export interface SettleSteps {
  sample: () => Promise<StripSample>;
  wait: (ms: number) => Promise<void>;
}

async function stripSample(driver: Driver): Promise<StripSample> {
  const maxHeight = await driver.evaluate<number | null>(`(() => {
    const frame = document.querySelector(${JSON.stringify(driver.selector('tabStripFrame'))});
    const value = frame ? parseFloat(getComputedStyle(frame).maxHeight) : NaN;
    return Number.isNaN(value) ? null : value;
  })()`);
  return { ...(await stripReading(driver)), maxHeight };
}

function readingOf(sample: StripSample): StripReading {
  return { strip: sample.strip, overflow: sample.overflow };
}

function sameMaxHeight(first: number | null, second: number | null): boolean {
  return first === null || second === null ? first === second : Math.abs(first - second) <= TOLERANCE;
}

function agree(first: StripSample, second: StripSample): boolean {
  return stripDiffers(first, second).length === 0 && sameMaxHeight(first.maxHeight, second.maxHeight);
}

/**
 * Waits a minimum time, then reads the strip until two readings about a second apart agree, because Vivaldi
 * lays the strip out late. The limit counts every wait, the minimum included.
 * A reading that does not settle within the limit adds a note to the report and does not fail the run.
 *
 * @param driver The lab driver.
 * @param steps How to take a sample and how to wait; the lab clock and the strip by default.
 * @returns The second of the first two readings that agree, or the last one when none do.
 */
export async function settledStripReading(
  driver: Driver,
  steps: SettleSteps = { sample: () => stripSample(driver), wait: (ms) => sleep(ms) },
): Promise<StripReading> {
  await steps.wait(SETTLE_MINIMUM_MS);
  let before = await steps.sample();
  let last = before;
  for (let waited = SETTLE_MINIMUM_MS; waited < SETTLE_LIMIT_MS; waited += SETTLE_INTERVAL_MS) {
    await steps.wait(SETTLE_INTERVAL_MS);
    before = last;
    last = await steps.sample();
    if (agree(before, last)) {
      return readingOf(last);
    }
  }
  driver.note(`the strip reference did not settle within ${SETTLE_LIMIT_MS / 1000} s: ${stripDiffers(before, last).join('; ')}`);
  return readingOf(last);
}
