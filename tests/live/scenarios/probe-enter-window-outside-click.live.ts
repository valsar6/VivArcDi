import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { ANY_POPUP, FOCUS_POPUP, inPlacement } from './addressPopups.js';
import { openSiteInfo } from './siteInfo.js';
import { clickOutside } from './popupWindows.js';

const DELAYS_MS = [30, 60, 90, 120];
const WATCH_MS = 1500;
const GONE_WAIT_MS = 3000;

const INSTALL = `(() => {
  const origin = performance.timeOrigin;
  const stamp = () => Math.round(origin + performance.now());
  const log = { samples: [], events: [] };
  window.__enterLog = log;
  for (const type of ['pointerdown', 'focusout', 'focusin']) {
    addEventListener(type, (event) => { log.events.push({ at: stamp(), type, target: event.target && event.target.tagName ? event.target.tagName : String(event.target) }); }, true);
  }
  window.__enterTimer = setInterval(() => {
    const popup = document.querySelector(${JSON.stringify(ANY_POPUP)});
    log.samples.push({ at: stamp(), present: popup !== null, classes: popup ? popup.className : null, opacity: popup ? getComputedStyle(popup).opacity : null });
  }, 10);
  return true;
})()`;

const COLLECT = '(() => { clearInterval(window.__enterTimer); return window.__enterLog; })()';

interface Log {
  samples: Array<{ at: number; present: boolean; classes: string | null; opacity: string | null }>;
  events: Array<{ at: number; type: string; target: string }>;
}

async function pause(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function clear(driver: Driver): Promise<void> {
  if (await driver.evaluate<boolean>(`document.querySelector(${JSON.stringify(ANY_POPUP)}) !== null`)) {
    await driver.evaluate(FOCUS_POPUP);
    await driver.press('Escape');
  }
  await driver.waitFor(`document.querySelector(${JSON.stringify(ANY_POPUP)}) === null`, GONE_WAIT_MS).catch(() => undefined);
  await pause(300);
}

async function measure(driver: Driver, delay: number): Promise<string> {
  await driver.evaluate(INSTALL);
  await openSiteInfo(driver);
  const opened = Date.now();
  await pause(delay);
  const clicked = Date.now();
  await clickOutside(driver, 'page');
  await pause(WATCH_MS);
  const log = await driver.evaluate<Log>(COLLECT);
  const exits = log.samples.find((sample) => sample.classes !== null && sample.classes.includes('button-popup-exit'));
  const gone = log.samples.find((sample) => sample.at >= clicked && !sample.present);
  const entered = log.samples.find((sample) => sample.classes !== null && sample.classes.includes('enter-done'));
  const classes = [...new Set(log.samples.filter((sample) => sample.classes !== null).map((sample) => sample.classes!.replace('SiteInfo button-popup button-popup-align-start button-popup-pos-below button-popup-addressfield', '').trim()))];
  const events = log.events.filter((event) => event.at >= opened - 30).map((event) => `${event.at - clicked}ms ${event.type} ${event.target}`);
  const result = `click at ${delay}ms (actual ${clicked - opened}ms after open): closed=${gone ? 'yes' : 'no'} removedAfterClick=${gone ? gone.at - clicked : 'n/a'}ms exitClassesSeen=${exits ? `yes at ${exits.at - clicked}ms after click` : 'no'} enterDoneSeen=${entered ? `${entered.at - clicked}ms vs click` : 'no'} classes=[${classes.join(' | ')}] events(rel. click)=[${events.join(' ; ')}]`;
  await clear(driver);
  return result;
}

const scenario: Scenario = {
  name: 'probe: outside click inside the enter window',
  spec: '080',
  run: async (driver) => {
    const reports: string[] = [];
    await withAddressInTabBar(driver, async () => {
      await inPlacement(driver, 'left', async () => {
        for (const delay of DELAYS_MS) {
          reports.push(await measure(driver, delay));
        }
      });
    });
    throw new Error(`PROBE ${reports.join(' ==== ')}`);
  },
};

export default scenario;
