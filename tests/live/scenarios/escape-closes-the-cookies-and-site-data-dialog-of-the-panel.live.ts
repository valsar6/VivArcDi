import { execSync } from 'node:child_process';
import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { onWebPageWithFixture } from './lighthousePanel.js';
import { addedAndShown, clickInPanel, watchAdded } from './panelActions.js';
import { CONTROLS_PANEL, openSiteControls } from './siteControls.js';

const SITE_DATA = `${CONTROLS_PANEL} button[data-vivarcdi-site-data]`;
const WAIT_MS = 5000;

async function dialogShown(driver: Driver): Promise<string[]> {
  const deadline = Date.now() + WAIT_MS;
  let added: string[] = [];
  while (added.length === 0 && Date.now() < deadline) {
    added = await addedAndShown(driver);
  }
  return added;
}

const scenario: Scenario = {
  name: 'escape closes the cookies and site data dialog of the panel',
  spec: '096',
  run: (driver) =>
    onWebPageWithFixture(driver, async () => {
      await openSiteControls(driver);
      await watchAdded(driver);
      const windows = (): string => execSync('xwininfo -root -tree 2>&1 | grep -E "^ +0x" | grep -v "1x1+" || true').toString();
      driver.note(`windows before: ${windows().replace(/\s+/g, ' ')}`);
      await clickInPanel(driver, SITE_DATA);
      const added = await dialogShown(driver);
      driver.note(`windows after: ${windows().replace(/\s+/g, ' ')}`);
      driver.note(`added by Cookies and site data: ${JSON.stringify(added)}; panel open: ${await driver.exists(CONTROLS_PANEL)}`);
      if (added.length === 0) {
        throw new Error('Cookies and site data opened nothing');
      }
      await driver.press('Escape');
      const left = await addedAndShown(driver);
      driver.note(`left after Escape: ${JSON.stringify(left)}; panel open: ${await driver.exists(CONTROLS_PANEL)}`);
      if (left.length >= added.length) {
        throw new Error(`Escape did not close the site data dialog: ${JSON.stringify(left)}`);
      }
    }),
};

export default scenario;
