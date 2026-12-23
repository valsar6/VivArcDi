import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { removeSavedTab, type SavedTab } from './savedTab.js';
import { createTile } from './tile.js';
import { closePageTabs, COUNT_TITLE, PINNED_TILES, pinPage, startTitleSite, waitForDot, waitForPageTab, withUnreadDot } from './unreadDot.js';

const MINUS = '[data-vivarcdi-tile-minus]';

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

interface Layout {
  tile: { width: number; height: number };
  dot: Box;
  others: Array<{ name: string; box: Box }>;
}

function layoutOf(driver: Driver, tile: string): Promise<Layout> {
  return driver.evaluate<Layout>(`(() => {
    const tile = document.querySelector(${JSON.stringify(tile)});
    const style = getComputedStyle(tile, '::after');
    const width = tile.clientWidth;
    const height = tile.clientHeight;
    const size = { width: parseFloat(style.width), height: parseFloat(style.height) };
    const right = parseFloat(style.right);
    const bottom = parseFloat(style.bottom);
    const dot = { left: width - right - size.width, top: height - bottom - size.height, right: width - right, bottom: height - bottom };
    const origin = tile.getBoundingClientRect();
    const relative = (element) => {
      const box = element.getBoundingClientRect();
      return { left: box.left - origin.left - tile.clientLeft, top: box.top - origin.top - tile.clientTop, right: box.right - origin.left - tile.clientLeft, bottom: box.bottom - origin.top - tile.clientTop };
    };
    const others = [...tile.querySelectorAll('img, span')]
      .filter((element) => element.getBoundingClientRect().width > 0 && element.getBoundingClientRect().height > 0)
      .map((element) => ({ name: element.matches(${JSON.stringify(MINUS)}) ? 'the pinned minus' : 'the icon', box: relative(element) }));
    return { tile: { width, height }, dot, others };
  })()`);
}

function describe(box: Box): string {
  return `${box.left},${box.top} to ${box.right},${box.bottom}`;
}

function overlaps(first: Box, second: Box): boolean {
  return first.left < second.right && first.right > second.left && first.top < second.bottom && first.bottom > second.top;
}

function outsideQuarter({ tile, dot }: Layout): boolean {
  return dot.left < tile.width / 2 || dot.top < tile.height / 2 || dot.right > tile.width || dot.bottom > tile.height;
}

function verify(label: string, layout: Layout): void {
  const { tile, dot, others } = layout;
  if (![dot.left, dot.top, dot.right, dot.bottom].every(Number.isFinite)) {
    throw new Error(`${label}: the dot has no box (${describe(dot)})`);
  }
  if (outsideQuarter(layout)) {
    throw new Error(`${label}: the dot (${describe(dot)}) is not in the bottom right quarter of the ${tile.width}x${tile.height} tile`);
  }
  const hit = others.find(({ box }) => overlaps(dot, box));
  if (hit !== undefined) {
    throw new Error(`${label}: the dot (${describe(dot)}) overlaps ${hit.name} (${describe(hit.box)})`);
  }
  if (!others.some(({ name }) => name === 'the icon')) {
    throw new Error(`${label}: the tile shows no icon to keep the dot apart from`);
  }
}

const scenario: Scenario = {
  name: 'the dot sits at the bottom right of the tile',
  spec: '116',
  run: (first, lab) =>
    withUnreadDot(first, lab, async (driver) => {
      const site = await startTitleSite();
      let tile: SavedTab | null = null;
      try {
        tile = await createTile(driver, site.page);
        await driver.click(tile.row);
        await waitForPageTab(driver, site.page);
        const pinnedId = await pinPage(driver, site.page);
        const pinned = `${PINNED_TILES} [data-vivarcdi-tile="${pinnedId}"]`;
        site.setTitle(COUNT_TITLE);
        await waitForDot(driver, tile.row, true);
        await waitForDot(driver, pinned, true);
        verify('the Favorite tile', await layoutOf(driver, tile.row));
        verify('the pinned tile', await layoutOf(driver, pinned));
      } finally {
        await closePageTabs(driver, site.page).catch(() => undefined);
        if (tile !== null) {
          await removeSavedTab(driver, tile).catch(() => undefined);
        }
        await site.close();
      }
    }),
};

export default scenario;
