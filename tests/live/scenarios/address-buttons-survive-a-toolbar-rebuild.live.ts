import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { ADDRESS_IN_TAB_BAR, COPY_BUTTON, countInField, GROUP, SITE_BUTTON, TAB_BAR_FIELD, waitForButtons, withAddressInTabBar } from './addressActions.js';

const WAVES = ['ripple', 'swell', 'breaking-wave'];
const PARTS: Array<[string, string]> = [
  ['groups', GROUP],
  ['copy-link buttons', COPY_BUTTON],
  ['site-controls buttons', SITE_BUTTON],
];

async function expectOnce(driver: Driver, when: string): Promise<void> {
  await waitForButtons(driver, when);
  for (const [name, css] of PARTS) {
    const count = await countInField(driver, css);
    if (count !== 1) {
      throw new Error(`${when}: the address field of the tab bar has ${count} ${name}, expected 1`);
    }
  }
}

const scenario: Scenario = {
  name: 'address buttons survive a toolbar rebuild',
  spec: '078',
  run: async (driver) => {
    await withAddressInTabBar(driver, async (toolbars) => {
      await expectOnce(driver, 'before any wave');
      for (const wave of WAVES) {
        await toolbars.choose(wave);
        await driver.waitForElement(TAB_BAR_FIELD);
        await expectOnce(driver, `after the ${wave} wave`);
        await toolbars.choose('still-water');
        await toolbars.write(ADDRESS_IN_TAB_BAR);
        await driver.waitForElement(TAB_BAR_FIELD);
        await expectOnce(driver, `after leaving the ${wave} wave`);
      }
    });
  },
};

export default scenario;
