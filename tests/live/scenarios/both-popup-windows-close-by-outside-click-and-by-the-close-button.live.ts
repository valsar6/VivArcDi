import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { afterOpen, clickCloseButton, clickOutside, closeWindow, expectGone, KINDS, openWindow } from './popupWindows.js';
import type { Kind } from './popupWindows.js';

type Way = [string, (driver: Driver) => Promise<void>];

const WAYS: Way[] = [
  ['a click on the tab strip', (driver): Promise<void> => clickOutside(driver, 'strip')],
  ['a click over the page', (driver): Promise<void> => clickOutside(driver, 'page')],
  ['the close button', clickCloseButton],
];

async function closeBy(driver: Driver, kind: Kind, [how, close]: Way): Promise<void> {
  try {
    await openWindow(driver, kind);
    await afterOpen(driver);
    await close(driver);
    await expectGone(driver, kind, how);
  } finally {
    await closeWindow(driver, kind);
  }
}

/**
 * Needs the fixture extension in the lab Vivaldi: run it with
 * `npm run live -- --extension tests/live/fixtures/extension --only 081`.
 */
const scenario: Scenario = {
  name: 'both popup windows close by outside click and by the close button',
  spec: '081',
  run: async (driver) => {
    await withAddressInTabBar(driver, async () => {
      for (const kind of KINDS) {
        for (const way of WAYS) {
          await closeBy(driver, kind, way);
        }
      }
    });
  },
};

export default scenario;
