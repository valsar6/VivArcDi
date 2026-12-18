import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { BLANK_PAGE, SECOND_BLANK_PAGE } from './fixturePages.js';
import { createTile } from './tile.js';
import { settleLayout } from './waits.js';

const TOLERANCE = 2;
const OTHER_TABS = [`${BLANK_PAGE}#rows-one`, `${SECOND_BLANK_PAGE}#rows-two`, `${BLANK_PAGE}#rows-three`];
const GRID = '[data-vivarcdi-tiles]:not([data-vivarcdi-tile-source="pinned"])';

interface Row {
  width: number;
  top: number;
  bottom: number;
  title: string;
}

interface Rows {
  grid: number;
  strip: number;
  rows: Row[];
}

async function openOtherTabs(driver: Driver): Promise<number[]> {
  const ids = await driver.evaluate<number[]>(`(async () => {
    const ids = [];
    for (const url of ${JSON.stringify(OTHER_TABS)}) {
      ids.push((await chrome.tabs.create({ url, active: false })).id);
    }
    return ids;
  })()`);
  for (const id of ids) {
    await driver.waitForElement(`${driver.selector('tabWrapper')}[data-id="tab-${id}"]`);
  }
  await settleLayout(driver);
  return ids;
}

function readRows(driver: Driver, ids: number[]): Promise<Rows> {
  return driver.evaluate<Rows>(`(() => {
    const strip = document.querySelector(${JSON.stringify(driver.selector('tabStrip'))}).getBoundingClientRect();
    const rows = ${JSON.stringify(ids)}.map((id) => {
      const wrapper = document.querySelector(${JSON.stringify(driver.selector('tabWrapper'))} + '[data-id="tab-' + id + '"]');
      const slot = wrapper.closest('.tab-position').getBoundingClientRect();
      return { width: slot.width, top: slot.top, bottom: slot.bottom, title: (wrapper.querySelector('.title')?.textContent ?? '').trim() };
    });
    return { grid: document.querySelector(${JSON.stringify(GRID)}).getBoundingClientRect().bottom, strip: strip.width, rows };
  })()`);
}

function check({ grid, strip, rows }: Rows): void {
  let previous = grid;
  const ordered = [...rows].sort((a, b) => a.top - b.top);
  ordered.forEach((row, index) => {
    if (row.width + TOLERANCE < strip) {
      throw new Error(`the tab ${index + 1} is ${row.width}px wide in a strip of ${strip}px`);
    }
    if (row.top + TOLERANCE < previous) {
      throw new Error(`the tab ${index + 1} starts at ${row.top}px, above the end of the one before at ${previous}px`);
    }
    if (row.title === '') {
      throw new Error(`the tab ${index + 1} shows no title`);
    }
    previous = row.bottom;
  });
}

const scenario: Scenario = {
  name: 'the other tabs keep a full-width row with their title below the grid',
  spec: '001',
  run: async (driver) => {
    const tile = await createTile(driver, 'https://example.com/#001-rows-tile');
    let ids: number[] = [];
    try {
      ids = await openOtherTabs(driver);
      check(await readRows(driver, ids));
    } finally {
      await driver.evaluate(`chrome.bookmarks.remove(${JSON.stringify(tile.bookmarkId)})`);
      if (ids.length > 0) {
        await driver.evaluate(`chrome.tabs.remove(${JSON.stringify(ids)})`);
      }
    }
  },
};

export default scenario;
