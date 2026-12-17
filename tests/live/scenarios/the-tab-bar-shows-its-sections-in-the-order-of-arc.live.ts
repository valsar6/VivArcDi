import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { settleLayout } from './waits.js';

const TILES = '[data-vivarcdi-tiles]';
const PINNED_TILE = '[data-vivarcdi-tile-source="pinned"] [data-vivarcdi-tile]';
const SPACE_HEADER = '[data-vivarcdi-space-header]';
const FOLDERS = '[data-vivarcdi-folders]';
const CLEAR = '[data-vivarcdi-clear]';
const NEW_TAB_ROW = '[data-vivarcdi-new-tab-row]';

interface Section {
  name: string;
  top: number;
}

async function openTabs(driver: Driver): Promise<number[]> {
  const ids = await driver.evaluate<number[]>(`(async () => {
    const pinned = await chrome.tabs.create({ url: 'about:blank#order-pinned', active: false });
    await chrome.tabs.update(pinned.id, { pinned: true });
    const today = await chrome.tabs.create({ url: 'about:blank#order-today', active: false });
    return [pinned.id, today.id];
  })()`);
  await driver.waitForElement(PINNED_TILE);
  await driver.waitForElement(CLEAR);
  await driver.waitForElement(NEW_TAB_ROW);
  await settleLayout(driver);
  return ids;
}

function sections(driver: Driver): Promise<Section[]> {
  const today = `${driver.selector('tabStrip')} .tab-position:not(${driver.selector('pinnedTab')})`;
  return driver.evaluate<Section[]>(`(() => {
    const read = (name, css, required) => {
      const node = [...document.querySelectorAll(css)].find((each) => each.getBoundingClientRect().height > 0);
      if (node === undefined && required) {
        throw new Error('the ' + name + ' section is not shown');
      }
      return node === undefined ? [] : [{ name, top: node.getBoundingClientRect().top }];
    };
    return [
      ...read('Favorites', ${JSON.stringify(TILES)}, true),
      ...read('space name', ${JSON.stringify(SPACE_HEADER)}, true),
      ...read('pinned tabs and folders', ${JSON.stringify(FOLDERS)}, false),
      ...read('Clear separator', ${JSON.stringify(CLEAR)}, true),
      ...read('New Tab', ${JSON.stringify(NEW_TAB_ROW)}, true),
      ...read('Today tabs', ${JSON.stringify(today)}, true),
    ];
  })()`);
}

const scenario: Scenario = {
  name: 'the tab bar shows its sections in the order of Arc',
  spec: '028',
  run: async (driver) => {
    const ids = await openTabs(driver);
    try {
      const shown = await sections(driver);
      for (let index = 1; index < shown.length; index += 1) {
        const before = shown[index - 1];
        const after = shown[index];
        if (before !== undefined && after !== undefined && !(before.top < after.top)) {
          throw new Error(`${before.name} starts at ${before.top}px, not above ${after.name} at ${after.top}px`);
        }
      }
    } finally {
      await driver.evaluate(`chrome.tabs.remove(${JSON.stringify(ids)})`);
    }
  },
};

export default scenario;
