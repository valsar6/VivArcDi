import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { GROUP, SITE_INFO_POPUP, TAB_BAR_FIELD, waitForButtons, withAddressInTabBar } from './addressActions.js';
import { PANEL } from './addressEdit.js';
import { closePopup, hoverNarrowBar, inPlacement, openSiteInfo } from './addressPopups.js';

const POPUP_WAIT_MS = 3000;
const NATIVE_BUTTON = `${TAB_BAR_FIELD} .SiteInfoButton button`;
const GROUP_IN_FIELD = `${TAB_BAR_FIELD} ${GROUP}`;

interface Facts {
  barNarrow: boolean;
  siteInfo: boolean;
  expanded: string | null;
  panel: boolean;
  group: boolean;
}

async function read(driver: Driver): Promise<Facts> {
  return driver.evaluate<Facts>(`(() => {
    const present = (css) => document.querySelector(css) !== null;
    return {
      barNarrow: document.querySelector(${JSON.stringify(driver.selector('tabBar'))}).classList.contains('narrow'),
      siteInfo: present(${JSON.stringify(`${TAB_BAR_FIELD} ${SITE_INFO_POPUP}`)}),
      expanded: document.querySelector(${JSON.stringify(NATIVE_BUTTON)})?.getAttribute('aria-expanded') ?? null,
      panel: present(${JSON.stringify(PANEL)}),
      group: present(${JSON.stringify(GROUP_IN_FIELD)}),
    };
  })()`);
}

function describe(facts: Facts): string {
  return `site info ${facts.siteInfo ? 'open' : 'absent'}, aria-expanded ${JSON.stringify(facts.expanded)}, address panel ${facts.panel ? 'open' : 'absent'}, group ${facts.group ? 'in the DOM' : 'gone'}`;
}

async function open(driver: Driver): Promise<void> {
  try {
    await openSiteInfo(driver);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`${message}; ${describe(await read(driver))}`, { cause: error });
  }
}

const scenario: Scenario = {
  name: 'site controls open the site info in the expanded compact bar',
  spec: '093',
  run: async (driver) => {
    await withAddressInTabBar(driver, async () => {
      await inPlacement(driver, 'compact', async () => {
        await waitForButtons(driver, 'the site controls button cannot be clicked');
        await hoverNarrowBar(driver);
        if ((await read(driver)).barNarrow) {
          throw new Error('the compact bar is still narrow after the hover, so the expanded state was not reached');
        }
        try {
          await open(driver);
          const opened = await read(driver);
          if (!opened.siteInfo || opened.expanded !== 'true') {
            throw new Error(`the native site info did not open: ${describe(opened)}`);
          }
          if (opened.panel) {
            throw new Error(`the address panel opened with the site info: ${describe(opened)}`);
          }
          if (!opened.group) {
            throw new Error(`our group left the DOM while the site info is open: ${describe(opened)}`);
          }
        } finally {
          await closePopup(driver);
        }
        await driver.waitFor(`!document.querySelector(${JSON.stringify(`${TAB_BAR_FIELD} ${SITE_INFO_POPUP}`)})`, POPUP_WAIT_MS);
        const closed = await read(driver);
        if (!closed.group) {
          throw new Error(`our group is not in the DOM after Escape: ${describe(closed)}`);
        }
      });
    });
  },
};

export default scenario;
