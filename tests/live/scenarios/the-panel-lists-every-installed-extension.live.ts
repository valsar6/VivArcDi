import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { onWebPageWithFixture } from './lighthousePanel.js';
import { CONTROLS_PANEL, openSiteControls } from './siteControls.js';

const INSTALLED = `new Promise((resolve) => chrome.management.getAll((all) =>
  resolve(all.filter((item) => item.type === 'extension' && item.id !== chrome.runtime.id).map((item) => item.id).sort())))`;
const LISTED = `[...document.querySelectorAll(${JSON.stringify(`${CONTROLS_PANEL} button[data-vivarcdi-extension-tile]`)})]
  .map((tile) => tile.getAttribute('data-extension-id')).sort()`;

const scenario: Scenario = {
  name: 'the panel lists every installed extension',
  spec: '096',
  run: (driver) =>
    onWebPageWithFixture(driver, async () => {
      await openSiteControls(driver);
      const installed = await driver.evaluate<string[]>(INSTALLED);
      await driver.waitFor(`${LISTED}.length === ${installed.length}`).catch(() => undefined);
      const listed = await driver.evaluate<string[]>(LISTED);
      driver.note(`installed ${installed.length}, listed ${listed.length}`);
      if (listed.join() !== installed.join()) {
        throw new Error(`the panel lists ${listed.join()} but ${installed.join()} are installed`);
      }
    }),
};

export default scenario;
