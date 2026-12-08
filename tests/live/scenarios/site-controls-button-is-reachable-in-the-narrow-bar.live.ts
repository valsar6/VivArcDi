import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { COPY_BUTTON, GROUP, SITE_BUTTON, TAB_BAR_FIELD, waitForButtons, withAddressInTabBar } from './addressActions.js';
import { hoverNarrowBar, inPlacement } from './addressPopups.js';
import { closeSiteControls, openSiteControls, withFixturePinnedIfInstalled } from './siteControls.js';

const BUTTON = `${TAB_BAR_FIELD} ${GROUP} ${SITE_BUTTON}`;
const COPY = `${TAB_BAR_FIELD} ${GROUP} ${COPY_BUTTON}`;
const EXTENSION = `${TAB_BAR_FIELD} ${GROUP} [data-vivarcdi-address-action="extensionShortcut"]`;

interface Reading {
  hit: boolean;
  inside: boolean;
  copyBox: boolean;
  extensionBox: boolean;
  button: string;
  field: string;
}

async function read(driver: Driver): Promise<Reading> {
  return driver.evaluate<Reading>(`(() => {
    const rect = (element) => { const { left, top, right, bottom } = element.getBoundingClientRect(); return { left, top, right, bottom }; };
    const button = document.querySelector(${JSON.stringify(BUTTON)});
    const field = document.querySelector(${JSON.stringify(TAB_BAR_FIELD)});
    const copy = document.querySelector(${JSON.stringify(COPY)});
    const extension = document.querySelector(${JSON.stringify(EXTENSION)});
    const b = rect(button);
    const f = rect(field);
    const hit = document.elementFromPoint((b.left + b.right) / 2, (b.top + b.bottom) / 2);
    const copyBox = copy ? copy.getClientRects().length > 0 : false;
    const extensionBox = extension ? extension.getClientRects().length > 0 : false;
    return {
      hit: hit !== null && hit.closest(${JSON.stringify(SITE_BUTTON)}) === button,
      inside: b.left >= f.left && b.right <= f.right && b.top >= f.top && b.bottom <= f.bottom,
      copyBox,
      extensionBox,
      button: JSON.stringify(b),
      field: JSON.stringify(f),
    };
  })()`);
}

function problem(reading: Reading, when: string, narrow = true): string | null {
  if (!reading.hit) {
    return `${when}: the element at the centre of the site controls button is not the button`;
  }
  if (!reading.inside) {
    return `${when}: the button ${reading.button} lies outside the field ${reading.field}`;
  }
  if (!narrow) {
    return null;
  }
  if (reading.copyBox) {
    return `${when}: the copy link button still has a box`;
  }
  return reading.extensionBox ? `${when}: the extension shortcut button still has a box` : null;
}

const scenario: Scenario = {
  name: 'site controls button is reachable in the narrow bar',
  spec: '080',
  run: async (driver) => {
    await withAddressInTabBar(driver, async () => {
      await withFixturePinnedIfInstalled(driver, async () => {
        await inPlacement(driver, 'compact', async () => {
          await waitForButtons(driver, 'the site controls button cannot be clicked');
          const rest = problem(await read(driver), 'at rest');
          if (rest) {
            throw new Error(rest);
          }
          await hoverNarrowBar(driver);
          const hover = problem(await read(driver), 'with the pointer on the bar', false);
          if (hover) {
            throw new Error(hover);
          }
          await openSiteControls(driver);
          await closeSiteControls(driver);
        });
      });
    });
  },
};

export default scenario;
