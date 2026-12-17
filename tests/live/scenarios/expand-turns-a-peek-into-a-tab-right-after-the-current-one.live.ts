import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { LINK_ADDRESS, openSelector, PEEK_SPEC, withPeek } from './peekLab.js';
import { waitUntil } from './savedTab.js';

const scenario: Scenario = {
  name: 'expand turns a peek into a tab right after the current one',
  spec: PEEK_SPEC,
  run: (driver) =>
    withPeek(driver, async ({ sourceId, tabsBefore }) => {
      await driver.click('.vivarcdi-peek-expand');
      await waitUntil(
        driver,
        `chrome.tabs.get(${sourceId}).then(async (source) => {
          const tabs = await chrome.tabs.query({ windowId: source.windowId });
          const next = tabs.find((tab) => tab.index === source.index + 1);
          return next !== undefined && !${JSON.stringify(tabsBefore)}.includes(next.id) && next.active
            && (next.url || next.pendingUrl || '').startsWith(${JSON.stringify(LINK_ADDRESS.split('#')[0])});
        })`,
      );
      await waitUntil(driver, `!document.querySelector(${JSON.stringify(openSelector(driver))})`);
    }),
};

export default scenario;
