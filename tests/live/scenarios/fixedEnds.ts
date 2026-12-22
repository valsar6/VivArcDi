import type { Driver } from '../../../scripts/live/Driver.js';
import { ANCHOR_ATTRIBUTE, TOP_PLACE } from '../../../src/core/dom/TabBarAnchor.js';
import { LIBRARY_BUTTON_ATTRIBUTE } from '../../../src/modules/singlecolumn/LibraryButton.js';
import { BOTTOM_FOOTER, TILES_ATTRIBUTE } from '../../../src/shared/tabs/TabBarMarks.js';
import { scrollColumn, settle } from './addressPopups.js';
import { column, TOLERANCE } from './column.js';
import { keepingToolbars } from './keepToolbars.js';
import { removeSavedTab } from './savedTab.js';
import { createTile } from './tile.js';
import { Toolbars, WAVE_ATTRIBUTE } from './toolbar.js';
import { QUIET_MS, STABLE_LIMIT_MS, systemClock, waitForStable } from './waits.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';

export const WAVES = ['still-water', 'ripple', 'swell', 'breaking-wave'];

export type Part = 'topBar' | 'address' | 'host' | 'tiles' | 'tile' | 'bottomBar' | 'footer' | 'library';

export interface PartBox {
  top: number;
  bottom: number;
  own: boolean;
  hit: string;
}

export interface EndsReading {
  scrollTop: number;
  room: number;
  column: { top: number; bottom: number };
  track: { top: number; bottom: number };
  parts: Partial<Record<Part, PartBox | null>>;
}

const TOP_PARTS: Part[] = ['topBar', 'host'];
const BOTTOM_PARTS: Part[] = ['bottomBar', 'footer'];

function partSelectors(driver: Driver): Record<Part, string> {
  return {
    topBar: driver.selector('toolbarBefore'),
    address: driver.selector('tabAddressField'),
    host: `[${ANCHOR_ATTRIBUTE}="${TOP_PLACE}"]`,
    tiles: `[${TILES_ATTRIBUTE}]`,
    tile: `[${TILES_ATTRIBUTE}] [data-vivarcdi-tile]`,
    bottomBar: driver.selector('toolbarAfter'),
    footer: BOTTOM_FOOTER,
    library: `[${LIBRARY_BUTTON_ATTRIBUTE}]`,
  };
}

/**
 * Reads the column, its scroll bar track and the box of each part of the two ends; a part that is missing or
 * 0 px high reads null. `own` tells whether the element at the centre of the part is the part or inside it.
 *
 * @param driver The lab driver.
 * @returns The reading.
 */
export async function readEnds(driver: Driver): Promise<EndsReading> {
  return driver.evaluate<EndsReading>(`(() => {
    const box = document.querySelector(${column(driver)});
    const outer = box.getBoundingClientRect();
    const top = outer.top + box.clientTop;
    const read = (css) => {
      const element = document.querySelector(css);
      const rect = element?.getBoundingClientRect();
      if (!rect || rect.width === 0 || rect.height === 0) return null;
      const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
      const name = hit ? hit.tagName.toLowerCase() + (hit.id ? '#' + hit.id : '') + '.' + String(hit.className) : 'nothing';
      return { top: rect.top, bottom: rect.bottom, own: hit !== null && element.contains(hit), hit: name };
    };
    const track = getComputedStyle(box, '::-webkit-scrollbar-track');
    const parts = Object.fromEntries(Object.entries(${JSON.stringify(partSelectors(driver))}).map(([name, css]) => [name, read(css)]));
    return {
      scrollTop: box.scrollTop,
      room: box.scrollHeight - box.clientHeight,
      column: { top, bottom: top + box.clientHeight },
      track: { top: parseFloat(track.marginTop) || 0, bottom: parseFloat(track.marginBottom) || 0 },
      parts,
    };
  })()`);
}

/**
 * Waits until the scroll height and the height of the column stay the same for a quiet period: the column
 * rectangle can be still while a wave or the list changes its content height by a few pixels (#563).
 *
 * @param driver The lab driver.
 * @param collectReadings Whether to include the last readings if it times out.
 * @throws {Error} When the room to scroll keeps changing for 3 seconds.
 */
async function settleRoom(driver: Driver, collectReadings: boolean): Promise<void> {
  const readFrame = (): Promise<string> =>
    driver.evaluate<string>(`new Promise((resolve) => requestAnimationFrame(() => {
      const box = document.querySelector(${column(driver)});
      resolve(JSON.stringify([box.scrollHeight, box.clientHeight]));
    }))`);
  await waitForStable(readFrame, systemClock, STABLE_LIMIT_MS, { quietMs: QUIET_MS, collectReadings });
}

/**
 * Reads the two ends with the column at the top, scrolled to the middle and scrolled to its end, and puts the
 * column back at the top. It settles the layout first: a list still mounting or unmounting changes the room
 * to scroll between the first reading and the scroll (#563).
 *
 * @param driver The lab driver.
 * @param collectReadings Whether to include the last frame readings if settling times out; on by default.
 * @returns The three readings, in that order.
 * @throws {Error} When the column does not overflow.
 */
export async function scrolledReadings(driver: Driver, collectReadings = true): Promise<EndsReading[]> {
  await settle(driver, [], collectReadings);
  await settleRoom(driver, collectReadings);
  const readings = [await readEnds(driver)];
  const room = readings[0]?.room ?? 0;
  try {
    for (const offset of [Math.floor(room / 2), room]) {
      await scrollColumn(driver, offset);
      await settle(driver, [], collectReadings);
      readings.push(await readEnds(driver));
    }
  } finally {
    await driver.evaluate(`document.querySelector(${column(driver)}).scrollTop = 0`);
  }
  return readings;
}

const edgeOf = (box: PartBox, part: Part): number => (BOTTOM_PARTS.includes(part) || part === 'library' ? box.bottom : box.top);

/**
 * @param readings Readings at several scroll positions, the first one the reference.
 * @param parts The parts that must not move.
 * @param required The parts that must be there in every reading.
 * @returns One line per part that moved by more than the tolerance or is missing.
 */
export function movedParts(readings: EndsReading[], parts: Part[], required: Part[] = []): string[] {
  const [first, ...rest] = readings;
  if (first === undefined) {
    return [];
  }
  return parts.flatMap((part) => {
    const reference = first.parts[part];
    if (reference == null || rest.some((reading) => reading.parts[part] == null)) {
      return required.includes(part) ? [`the ${part} is missing or 0 px high`] : [];
    }
    const moved = rest.find((reading) => Math.abs(edgeOf(reading.parts[part] as PartBox, part) - edgeOf(reference, part)) > TOLERANCE);
    return moved === undefined ? [] : [`the ${part} moved from ${edgeOf(reference, part)}px to ${edgeOf(moved.parts[part] as PartBox, part)}px at scroll ${moved.scrollTop}`];
  });
}

const present = (reading: EndsReading, parts: Part[]): PartBox[] => parts.flatMap((part) => (reading.parts[part] ? [reading.parts[part]] : []));

/**
 * @param reading One reading.
 * @returns A line when the lowest bottom of the bottom end is not at the bottom of the column, or when it is missing.
 */
export function bottomGap(reading: EndsReading): string[] {
  const bottoms = present(reading, BOTTOM_PARTS).map((box) => box.bottom);
  if (bottoms.length === 0) {
    return ['the bottom toolbar and the footer are missing'];
  }
  const lowest = Math.max(...bottoms);
  return Math.abs(reading.column.bottom - lowest) > TOLERANCE
    ? [`the bottom end ends at ${lowest}px, the column at ${reading.column.bottom}px (scroll ${reading.scrollTop})`]
    : [];
}

/**
 * @param reading One reading.
 * @returns A line when a part of the two ends lies outside the column.
 */
export function outsideColumn(reading: EndsReading): string[] {
  const top = present(reading, TOP_PARTS).map((box) => box.top);
  const bottom = present(reading, BOTTOM_PARTS).map((box) => box.bottom);
  const above = top.some((edge) => edge < reading.column.top - TOLERANCE);
  const below = bottom.some((edge) => edge > reading.column.bottom + TOLERANCE);
  return above || below ? [`the two ends leave the column ${JSON.stringify(reading.column)}: tops ${JSON.stringify(top)}, bottoms ${JSON.stringify(bottom)}`] : [];
}

/**
 * @param reading One reading with the column overflowing.
 * @returns A line when the scroll bar track starts above the bottom of the top end or ends below the top of the
 *   bottom end.
 */
export function trackProblems(reading: EndsReading): string[] {
  const topEnd = Math.max(reading.column.top, ...present(reading, TOP_PARTS).map((box) => box.bottom));
  const bottomEnd = Math.min(reading.column.bottom, ...present(reading, BOTTOM_PARTS).map((box) => box.top));
  const start = reading.column.top + reading.track.top;
  const end = reading.column.bottom - reading.track.bottom;
  const problems = start < topEnd - TOLERANCE ? [`the track starts at ${start}px, above the top end at ${topEnd}px`] : [];
  return end > bottomEnd + TOLERANCE ? [...problems, `the track ends at ${end}px, below the bottom end at ${bottomEnd}px`] : problems;
}

/**
 * @param readings Readings at several scroll positions.
 * @param parts The parts whose centre must be the part itself.
 * @returns One line per part covered by something else.
 */
export function coveredParts(readings: EndsReading[], parts: Part[]): string[] {
  return readings.flatMap((reading) =>
    parts.flatMap((part) => {
      const box = reading.parts[part];
      if (box == null) {
        return [`the ${part} is missing or 0 px high at scroll ${reading.scrollTop}`];
      }
      return box.own ? [] : [`the ${part} is covered by ${box.hit} at scroll ${reading.scrollTop}`];
    }),
  );
}

const TOP_STILL: Part[] = ['topBar', 'address', 'tiles'];
const BOTTOM_STILL: Part[] = ['bottomBar', 'library'];

/**
 * @param problems What went wrong.
 * @throws {Error} With every problem, when there is one.
 */
export function failOn(problems: string[]): void {
  if (problems.length > 0) {
    throw new Error(problems.join('; '));
  }
}

/**
 * The read of AC-1 on a column that overflows: the top toolbar, the address field and the tiles keep their top.
 *
 * @param driver The lab driver.
 * @param required The parts that must be there.
 * @throws {Error} With every problem found.
 */
export async function expectTopFixed(driver: Driver, required: Part[] = ['topBar']): Promise<void> {
  failOn(movedParts(await scrolledReadings(driver), TOP_STILL, required));
}

/**
 * The read of AC-2 on a column that overflows: the bottom toolbar and the Library button keep their bottom, and
 * the bottom end stays at the bottom of the column.
 *
 * @param driver The lab driver.
 * @param collectReadings Whether to include the last frame readings if settling times out; on by default.
 * @throws {Error} With every problem found.
 */
export async function expectBottomFixed(driver: Driver, collectReadings = true): Promise<void> {
  const readings = await scrolledReadings(driver, collectReadings);
  failOn([...movedParts(readings, BOTTOM_STILL, ['library']), ...readings.flatMap(bottomGap)]);
}

/**
 * The reads of AC-1 and AC-2 together, on a column that overflows.
 *
 * @param driver The lab driver.
 * @param required The top parts that must be there.
 * @param collectReadings Whether to include the last frame readings if settling times out; on by default.
 * @throws {Error} With every problem found.
 */
export async function expectFixedEnds(driver: Driver, required: Part[] = ['topBar'], collectReadings = true): Promise<void> {
  const readings = await scrolledReadings(driver, collectReadings);
  failOn([
    ...movedParts(readings, TOP_STILL, required),
    ...movedParts(readings, BOTTOM_STILL, ['library']),
    ...readings.flatMap(bottomGap),
  ]);
}

/**
 * Adds one Favorites tile, runs the check and removes the tile again.
 *
 * @param driver The lab driver.
 * @param check What to look at.
 */
export async function withTile(driver: Driver, check: () => Promise<void>): Promise<void> {
  const tile = await createTile(driver, 'https://example.com/#105-fixed-ends');
  try {
    await check();
  } finally {
    await removeSavedTab(driver, tile);
  }
}

/**
 * Runs a check in each wave, then puts the wave and the toolbar lists back.
 *
 * @param driver The lab driver.
 * @param check What to look at.
 * @throws {Error} With the wave in front of the message.
 */
export async function inEachWave(driver: Driver, check: () => Promise<void>): Promise<void> {
  const toolbars = new Toolbars(driver);
  await toolbars.ready();
  await keepingToolbars(toolbars, async () => {
    for (const wave of WAVES) {
      await toolbars.choose(wave);
      await driver.waitFor(`document.body.getAttribute(${quoteForJavaScriptSource(WAVE_ATTRIBUTE)}) === ${quoteForJavaScriptSource(wave)}`);
      await settle(driver);
      try {
        await check();
      } catch (error) {
        throw new Error(`[${wave}] ${error instanceof Error ? error.message : String(error)}`, { cause: error });
      }
    }
  });
}
