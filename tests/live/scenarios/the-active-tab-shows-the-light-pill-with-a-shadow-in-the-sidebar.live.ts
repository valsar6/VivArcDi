import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { settleLayout } from './waits.js';

const ROW = '.tab-wrapper';
const TILE = '[data-vivarcdi-favorite]';

interface Looks {
  active: { background: string; shadow: string };
  rest: { background: string; shadow: string };
}

async function openTab(driver: Driver): Promise<number> {
  const id = await driver.evaluate<number>(`(async () => (await chrome.tabs.create({ url: 'about:blank#pill-rest', active: false })).id)()`);
  await driver.waitFor(`document.querySelectorAll(${JSON.stringify(`${driver.selector('tabStrip')} .tab-position`)}).length >= 2`);
  await settleLayout(driver);
  return id;
}

function looks(driver: Driver): Promise<Looks> {
  const strip = driver.selector('tabStrip');
  const pinned = driver.selector('pinnedTab');
  return driver.evaluate<Looks>(`(() => {
    const rows = [...document.querySelectorAll(${JSON.stringify(`${strip} ${ROW}`)})]
      .filter((row) => row.closest(${JSON.stringify(TILE)}) === null && row.closest(${JSON.stringify(pinned)}) === null && row.getBoundingClientRect().height > 0);
    const read = (row) => ({ background: getComputedStyle(row).backgroundColor, shadow: getComputedStyle(row).boxShadow });
    const active = rows.find((row) => row.querySelector('.tab.active') !== null);
    const rest = rows.find((row) => row.querySelector('.tab.active') === null && !row.matches(':hover'));
    if (active === undefined || rest === undefined) {
      throw new Error('the strip shows no active Today row beside a Today row at rest');
    }
    return { active: read(active), rest: read(rest) };
  })()`);
}

const scenario: Scenario = {
  name: 'the active tab shows the light pill with a shadow in the sidebar',
  spec: '028',
  run: async (driver) => {
    const id = await openTab(driver);
    try {
      const { active, rest } = await looks(driver);
      if (rest.background !== 'rgba(0, 0, 0, 0)') {
        throw new Error(`a Today row at rest has the background ${rest.background}`);
      }
      if (active.background === rest.background) {
        throw new Error(`the active row has no pill: its background is ${active.background}`);
      }
      if (active.shadow === 'none' || rest.shadow !== 'none') {
        throw new Error(`the active row has the shadow ${active.shadow} and the row at rest ${rest.shadow}`);
      }
    } finally {
      await driver.evaluate(`chrome.tabs.remove(${JSON.stringify(id)})`);
    }
  },
};

export default scenario;
