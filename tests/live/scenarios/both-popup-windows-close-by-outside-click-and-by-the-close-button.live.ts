import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import {
  afterOpen,
  anchorCss,
  clickCloseButton,
  clickInPage,
  clickOutside,
  closeWindow,
  expectGone,
  KINDS,
  openWindow,
} from './popupWindows.js';
import type { Kind } from './popupWindows.js';
import { withPinnedFixture } from './siteControls.js';

type Way = [string, (driver: Driver, kind: Kind) => Promise<void>];

async function clickAgain(driver: Driver, kind: Kind): Promise<void> {
  await driver.click(anchorCss(kind));
  await afterOpen(driver);
}

const PAGE_CLICK = 'a click over the page';
const SECOND_CLICK = 'a second click of its button';

const WAYS: Way[] = [
  ['a click on the tab strip', (driver): Promise<void> => clickOutside(driver, 'strip')],
  [PAGE_CLICK, clickInPage],
  ['the close button', clickCloseButton],
  [SECOND_CLICK, clickAgain],
];

function waysOf(kind: Kind): Way[] {
  return WAYS.filter(([how]) => how !== (kind === 'site' ? SECOND_CLICK : PAGE_CLICK));
}

async function closeBy(driver: Driver, kind: Kind, [how, close]: Way): Promise<void> {
  try {
    await openWindow(driver, kind);
    await afterOpen(driver);
    await close(driver, kind);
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
      await withPinnedFixture(driver, async () => {
        for (const kind of KINDS) {
          for (const way of waysOf(kind)) {
            await closeBy(driver, kind, way);
          }
        }
      });
    });
  },
};

export default scenario;
