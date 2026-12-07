import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import {
  afterOpen,
  atPosition,
  clickCloseButton,
  clickInPage,
  clickOutside,
  closeWindow,
  expectGone,
  openWindow,
  popupCss,
  SITE_SHORTCUT,
} from './popupWindows.js';

type Way = [string, (driver: Driver) => Promise<void>];

const INSIDE = 'data-lab-inside';
const CONTROLS = 'a, button, input, select, textarea, label, summary, [role="button"], [role="link"]';
const OURS = '[data-vivarcdi-popup="site"]';

async function clickAgain(driver: Driver): Promise<void> {
  await driver.click(SITE_SHORTCUT);
  await afterOpen(driver);
}

const WAYS: Way[] = [
  ['a click on the tab strip', (driver): Promise<void> => clickOutside(driver, 'strip')],
  ['a click on the page', clickInPage],
  ['the close button', clickCloseButton],
  ['a second click of the site-controls button', clickAgain],
];

async function clickInside(driver: Driver): Promise<void> {
  const css = popupCss(driver, 'site');
  const marked = await driver.evaluate<boolean>(`(() => {
    const popup = document.querySelector(${JSON.stringify(css)});
    const plain = [popup, ...popup.querySelectorAll('*')].find((element) => {
      const box = element.getBoundingClientRect();
      const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
      if (!hit || !popup.contains(hit)) return false;
      const control = hit.closest(${JSON.stringify(CONTROLS)});
      return !control || !popup.contains(control);
    });
    plain?.setAttribute(${JSON.stringify(INSIDE)}, '');
    return Boolean(plain);
  })()`);
  if (!marked) {
    throw new Error('the site popup has no part that is not a control to click');
  }
  await driver.click(`[${INSIDE}]`);
  await driver.evaluate(`document.querySelector('[${INSIDE}]')?.removeAttribute('${INSIDE}')`);
  await afterOpen(driver);
  if (!(await driver.exists(OURS))) {
    throw new Error('a click inside the site window closed it');
  }
}

async function closeBy(driver: Driver, [how, close]: Way): Promise<void> {
  try {
    await openWindow(driver, 'site');
    await afterOpen(driver);
    await clickInside(driver);
    await close(driver);
    await expectGone(driver, 'site', how);
  } finally {
    await closeWindow(driver, 'site');
  }
}

const scenario: Scenario = {
  name: 'site window at the bottom bar stays on a click inside and closes in each way',
  spec: '081',
  run: async (driver) => {
    await withAddressInTabBar(driver, async () => {
      await atPosition(driver, 'bottom', async () => {
        for (const way of WAYS) {
          await closeBy(driver, way);
        }
      });
    });
  },
};

export default scenario;
