import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { navigate, withAddressInTabBar } from './addressActions.js';
import { closePanel, openPanel } from './addressEdit.js';
import { ADDRESS_INPUT, addressState, failOn } from './openAddress.js';
import { BLANK_PAGE } from './fixturePages.js';

const CLICKS = 3;

async function firstClick(driver: Driver, round: number): Promise<string[]> {
  await navigate(driver, `${BLANK_PAGE}?click=${round}`);
  await openPanel(driver);
  const { value, start, end, focused } = await addressState(driver);
  const problems = focused ? [] : ['the address does not have the focus'];
  if (value === '' || start !== 0 || end !== value.length) {
    problems.push(`${end - start} of ${value.length} characters are selected`);
  }
  return problems;
}

async function secondClick(driver: Driver): Promise<string[]> {
  await driver.click(ADDRESS_INPUT);
  const { value, start, end, focused } = await addressState(driver);
  return focused && start === end ? [] : [`${end - start} of ${value.length} characters are selected, not a caret`];
}

const scenario: Scenario = {
  name: 'a click on the address selects the whole url',
  spec: '082',
  run: async (driver) => {
    await withAddressInTabBar(driver, async () => {
      for (let round = 1; round <= CLICKS; round += 1) {
        try {
          failOn(await firstClick(driver, round), `after the click ${round} on the closed address`);
          failOn(await secondClick(driver), `after a second click in the open address ${round}`);
        } finally {
          await closePanel(driver);
        }
      }
    });
  },
};

export default scenario;
