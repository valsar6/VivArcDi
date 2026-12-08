import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { GROUP, TAB_BAR_FIELD, waitForButtons, withAddressInTabBar } from './addressActions.js';
import { PANEL as ADDRESS_PANEL } from './addressEdit.js';
import { hoverNarrowBar, inPlacement, settle } from './addressPopups.js';
import { closeSiteControls, CONTROLS_PANEL, openSiteControls } from './siteControls.js';

const GROUP_IN_FIELD = `${TAB_BAR_FIELD} ${GROUP}`;

interface Facts {
  barNarrow: boolean;
  controls: boolean;
  address: boolean;
  group: boolean;
}

async function read(driver: Driver): Promise<Facts> {
  return driver.evaluate<Facts>(`(() => {
    const present = (css) => document.querySelector(css) !== null;
    return {
      barNarrow: document.querySelector(${quoteForJavaScriptSource(driver.selector('tabBar'))}).classList.contains('narrow'),
      controls: present(${quoteForJavaScriptSource(CONTROLS_PANEL)}),
      address: present(${quoteForJavaScriptSource(ADDRESS_PANEL)}),
      group: present(${quoteForJavaScriptSource(GROUP_IN_FIELD)}),
    };
  })()`);
}

function describe(facts: Facts): string {
  return `site controls panel ${facts.controls ? 'open' : 'absent'}, address panel ${facts.address ? 'open' : 'absent'}, group ${facts.group ? 'in the DOM' : 'gone'}`;
}

function expectOpen(facts: Facts): void {
  if (!facts.controls || facts.address || !facts.group) {
    throw new Error(`the click did not open the site controls panel alone: ${describe(facts)}`);
  }
}

function expectClosed(facts: Facts): void {
  if (facts.controls || facts.address || !facts.group) {
    throw new Error(`after Escape the field is not at rest with our group: ${describe(facts)}`);
  }
}

const scenario: Scenario = {
  name: 'site controls open their panel in the expanded compact bar',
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
          await openSiteControls(driver);
          expectOpen(await read(driver));
        } finally {
          await closeSiteControls(driver);
        }
        await settle(driver);
        expectClosed(await read(driver));
      });
    });
  },
};

export default scenario;
