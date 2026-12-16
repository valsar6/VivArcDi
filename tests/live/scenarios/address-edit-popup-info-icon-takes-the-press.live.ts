import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { TAB_BAR_FIELD, waitForButtons, withAddressInTabBar } from './addressActions.js';
import { INFO, openPanel } from './addressEdit.js';
import { startEscapeTrace, stopEscapeTrace } from './escapeTrace.js';
import { readPressContext, startInfoPressProbe, stopInfoPressProbe } from './infoPressProbe.js';
import { hoverNarrowBar, inPlacement, PLACEMENTS, waitStill } from './addressPopups.js';
import { afterOpen, closeWindow } from './popupWindows.js';
import { clickInfoIcon } from './siteInfo.js';

const SHOWN_CHARS = 160;
const ADDRESS_FIELD = '.UrlBar-AddressField';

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

interface DomAtTimeout {
  infoIcon: boolean;
  addressPanelOpen: boolean;
  siteInfoButton: boolean;
  popups: number;
  siteInfoPopup: boolean;
  activeElement: string;
}

function readDom(driver: Driver): Promise<DomAtTimeout> {
  const info = quoteForJavaScriptSource(INFO);
  const siteInfoButton = quoteForJavaScriptSource(driver.selector('siteInfoButton'));
  const siteInfoPopup = quoteForJavaScriptSource(driver.selector('siteInfoPopup'));
  const field = quoteForJavaScriptSource(ADDRESS_FIELD);
  return driver.evaluate<DomAtTimeout>(`(() => {
    const active = document.activeElement;
    return {
      infoIcon: document.querySelector(${info}) !== null,
      addressPanelOpen: document.querySelector(${field})?.matches(':focus-within') === true,
      siteInfoButton: document.querySelector(${siteInfoButton}) !== null,
      popups: document.querySelectorAll('.button-popup').length,
      siteInfoPopup: document.querySelector(${siteInfoPopup}) !== null,
      activeElement: active === null ? 'none' : active.tagName.toLowerCase() + (active.id ? '#' + active.id : '') + [...active.classList].map((name) => '.' + name).join(''),
    };
  })()`);
}

function describeDom(facts: DomAtTimeout): string {
  return [
    `infoIcon=${facts.infoIcon ? 'present' : 'missing'}`,
    `addressPanelOpen=${facts.addressPanelOpen}`,
    `siteInfoButton=${facts.siteInfoButton ? 'present' : 'missing'}`,
    `popups=${facts.popups}`,
    `siteInfoPopup=${facts.siteInfoPopup ? 'present' : 'missing'}`,
    `activeElement=${facts.activeElement}`,
  ].join(', ');
}

async function checkPress(driver: Driver): Promise<void> {
  await waitForButtons(driver, 'the site info cannot be opened');
  await hoverNarrowBar(driver);
  await waitStill(driver, TAB_BAR_FIELD);
  await openPanel(driver);
  const problem = await driver.evaluate<string>(HIT_AT_CENTRE);
  if (problem !== '') {
    throw new Error(problem);
  }
  await startEscapeTrace(driver, driver.selector('siteInfoPopup'));
  const context = await readPressContext(driver, driver.selector('siteInfoButton'));
  await startInfoPressProbe(driver, driver.selector('siteInfoButton'), ADDRESS_FIELD);
  try {
    await clickInfoIcon(driver);
  } catch (error) {
    const facts = await readDom(driver).then(describeDom, () => 'unreadable');
    const trace = await stopEscapeTrace(driver);
    const probe = await stopInfoPressProbe(driver);
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`${message}; DOM at timeout: ${facts}; trace=[${trace}]; probe=[${probe}]; context=[${context}]`, { cause: error });
  }
  driver.note(`Info icon press trace: ${await stopEscapeTrace(driver)}; probe: ${await stopInfoPressProbe(driver)}; context: ${context}`);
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
