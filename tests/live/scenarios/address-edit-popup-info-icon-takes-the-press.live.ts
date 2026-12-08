import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { INFO, openPanel } from './addressEdit.js';
import { inPlacement, PLACEMENTS } from './addressPopups.js';
import { afterOpen, closeWindow } from './popupWindows.js';

const POPUP_WAIT_MS = 3000;
const SHOWN_CHARS = 160;

const HIT_AT_CENTRE = `(() => {
  const icon = document.querySelector(${quoteForJavaScriptSource(INFO)});
  if (icon === null) {
    return 'the info icon is not in the panel';
  }
  const rect = icon.getBoundingClientRect();
  const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
  if (hit === null) {
    return 'the centre of the info icon hits nothing';
  }
  const shown = hit.outerHTML.slice(0, ${SHOWN_CHARS});
  return icon === hit || icon.contains(hit) ? '' : 'the centre of the info icon hits ' + shown;
})()`;

async function checkPress(driver: Driver): Promise<void> {
  await openPanel(driver);
  const problem = await driver.evaluate<string>(HIT_AT_CENTRE);
  if (problem !== '') {
    throw new Error(problem);
  }
  await driver.click(INFO);
  const popup = quoteForJavaScriptSource(driver.selector('siteInfoPopup'));
  await driver.waitFor(`document.querySelector(${popup})`, POPUP_WAIT_MS);
  await afterOpen(driver);
  await closeWindow(driver, 'site');
}

const scenario: Scenario = {
  name: 'address edit popup info icon takes the press',
  spec: '082',
  run: async (driver) => {
    await withAddressInTabBar(driver, async () => {
      for (const placement of PLACEMENTS) {
        await inPlacement(driver, placement, async () => checkPress(driver));
      }
    });
  },
};

export default scenario;
