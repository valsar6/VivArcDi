import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { BLANK_PAGE } from './fixturePages.js';
import { getPref, setPref } from './compactBar.js';
import { diagTabs } from './diagState.js';
import { Toolbars } from './toolbar.js';
import { ADDRESS_IN_TAB_BAR } from './addressActions.js';

const POSITION_PREF = 'vivaldi.tabs.bar.position';

const NEW_TAB = `chrome.tabs.create({ active: true }).then((tab) => tab.id)`;
const NAVIGATE = (url: string): string => `(async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  await chrome.tabs.update(tab.id, { url: ${JSON.stringify(url)} });
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const [now] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (now && now.url === ${JSON.stringify(url)} && now.status === 'complete') break;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return true;
})()`;

async function cycle(driver: Driver, label: string): Promise<void> {
  const original = await getPref<string>(driver, POSITION_PREF);
  await setPref(driver, POSITION_PREF, 'right');
  await driver.waitFor(`document.querySelector(${JSON.stringify(driver.selector('tabsContainer'))})?.classList.contains('right') || document.querySelector(${JSON.stringify(driver.selector('tabBar'))})?.classList.contains('right')`);
  await new Promise((resolve) => setTimeout(resolve, 600));
  await setPref(driver, POSITION_PREF, original);
  await new Promise((resolve) => setTimeout(resolve, 100));
  await diagTabs(driver, `flip ${label} restore+100`);
  await new Promise((resolve) => setTimeout(resolve, 400));
  await diagTabs(driver, `flip ${label} restore+500`);
  await new Promise((resolve) => setTimeout(resolve, 1000));
  await diagTabs(driver, `flip ${label} restore+1500`);
}

const scenario: Scenario = {
  name: 'diag flip',
  spec: 'diag',
  run: async (driver) => {
    const toolbars = new Toolbars(driver);
    await toolbars.ready();
    const original = await toolbars.read();
    try {
      await toolbars.write(ADDRESS_IN_TAB_BAR);
      await driver.evaluate(NEW_TAB);
      await driver.evaluate(NAVIGATE(BLANK_PAGE));
      await diagTabs(driver, 'flip fresh newtab -> blank');
      await cycle(driver, 'first');
      await driver.evaluate(NAVIGATE('chrome://newtab/'));
      await diagTabs(driver, 'flip committed newtab');
      await driver.evaluate(NAVIGATE(BLANK_PAGE));
      await diagTabs(driver, 'flip after committed -> blank');
      await cycle(driver, 'second');
      await driver.evaluate(NAVIGATE(BLANK_PAGE));
    } finally {
      await toolbars.write(original);
    }
  },
};

export default scenario;
