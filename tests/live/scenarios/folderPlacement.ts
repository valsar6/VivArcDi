import type { Driver } from '../../../scripts/live/Driver.js';
import { TILES_ATTRIBUTE } from '../../../src/shared/tabs/TabBarMarks.js';
import { rectOf } from './addressPopups.js';
import type { Rect } from './addressPopups.js';
import { TOLERANCE } from './column.js';
import { createSavedTab, removeSavedTab } from './savedTab.js';
import type { SavedTab } from './savedTab.js';
import { createTile } from './tile.js';

export const SECTION = '[data-vivarcdi-folders]';
export const TILES = `[${TILES_ATTRIBUTE}]`;
export const LINK_ADDRESS = 'https://example.com/#009-link';
const TILE_ADDRESS = 'https://example.com/#009-tile';

export interface FolderPlacement {
  below: number;
  inset: number;
  overflow: number;
}

/**
 * @param tiles The box of the Favorites grid.
 * @param section The box of the folders section.
 * @param bar The box of the tab bar.
 * @returns How far the section starts below the grid, how far in from the left edge of the bar, and how far past its right edge.
 */
export function placementOf(tiles: Rect, section: Rect, bar: Rect): FolderPlacement {
  return { below: section.top - tiles.bottom, inset: section.left - bar.left, overflow: section.right - bar.right };
}

/**
 * @param placement One reading.
 * @returns What is wrong with the place of the section, empty when it is below the grid and inside the bar.
 */
export function columnProblems(placement: FolderPlacement): string[] {
  return [
    ...(placement.below < -TOLERANCE ? [`the folders section starts ${Math.round(-placement.below)} px above the bottom of the Favorites grid`] : []),
    ...(placement.inset < -TOLERANCE || placement.overflow > TOLERANCE ? [`the folders section is outside the tab bar (${Math.round(placement.inset)} px in, ${Math.round(placement.overflow)} px past the right edge)`] : []),
  ];
}

/**
 * @param before The reading before a change.
 * @param after The reading after it.
 * @param when What changed, for the message.
 * @returns One line for each distance that differs by more than the tolerance.
 */
export function movedProblems(before: FolderPlacement, after: FolderPlacement, when: string): string[] {
  return (['below', 'inset'] as const).flatMap((name) =>
    Math.abs(before[name] - after[name]) > TOLERANCE ? [`${when} the folders section moved: its ${name} distance went from ${Math.round(before[name])} px to ${Math.round(after[name])} px`] : [],
  );
}

/**
 * @param problems What a reading found wrong.
 * @param when The moment of the reading, for the message.
 * @throws {Error} When there is any problem, with all of them.
 */
export function expectNoProblems(problems: string[], when: string): void {
  if (problems.length > 0) {
    throw new Error(`${when}: ${problems.join('; ')}`);
  }
}

/**
 * @param driver The lab driver.
 * @returns Where the folders section is now.
 * @throws {Error} When the grid, the section or the tab bar is not in the page.
 */
export async function readPlacement(driver: Driver): Promise<FolderPlacement> {
  return placementOf(await rectOf(driver, TILES), await rectOf(driver, SECTION), await rectOf(driver, driver.selector('tabBar')));
}

/**
 * Gives the window a tile in the Favorites grid and a link in the folders section, runs a check, and takes both away.
 *
 * @param driver The lab driver.
 * @param check What to look at; it receives the list it may add links to, which are removed afterwards.
 */
export async function withFolderSection(driver: Driver, check: (links: SavedTab[]) => Promise<void>): Promise<void> {
  const tile = await createTile(driver, TILE_ADDRESS);
  const links: SavedTab[] = [];
  try {
    links.push(await createSavedTab(driver, LINK_ADDRESS));
    await check(links);
  } finally {
    for (const link of links) {
      await removeSavedTab(driver, link);
    }
    await removeSavedTab(driver, tile);
  }
}
