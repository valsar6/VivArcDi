import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { ANY_POPUP, FOCUS_POPUP, inPlacement } from './addressPopups.js';
import { openSiteInfo } from './siteInfo.js';
import { clickOutside } from './popupWindows.js';

const SAMPLE_MS = 10;
const WATCH_MS = 3500;
const SETTLE_AFTER_OPEN_MS = 450;
const GONE_WAIT_MS = 3000;
const MARKS_MS = [50, 100, 200, 300];

const WATCH = `new Promise((resolve) => {
  const started = performance.now();
  const now = () => Math.round(performance.now() - started);
  const samples = [];
  const events = [];
  const describe = (element) => element ? element.tagName + '#' + element.id + '.' + String(element.className).slice(0, 50) : 'null';
  let clickAt = null;
  for (const type of ['pointerdown', 'focusout', 'focusin', 'blur']) {
    addEventListener(type, (event) => {
      if (clickAt === null && type === 'pointerdown' && window.__probeClicking === true) clickAt = now();
      events.push({ t: now(), type, target: describe(event.target) });
    }, true);
  }
  const timer = setInterval(() => {
    const popup = document.querySelector(${JSON.stringify(ANY_POPUP)});
    samples.push({ t: now(), present: popup !== null, active: describe(document.activeElement), inside: popup !== null && popup.contains(document.activeElement) });
    if (now() >= ${WATCH_MS}) { clearInterval(timer); resolve({ samples, events, clickAt }); }
  }, ${SAMPLE_MS});
})`;

interface Sample {
  t: number;
  present: boolean;
  active: string;
  inside: boolean;
}

interface Watched {
  samples: Sample[];
  events: Array<{ t: number; type: string; target: string }>;
  clickAt: number | null;
}

const PRESENT = `document.querySelector(${JSON.stringify(ANY_POPUP)}) !== null`;

async function pause(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function clear(driver: Driver): Promise<void> {
  if (await driver.evaluate<boolean>(PRESENT)) {
    await driver.evaluate(FOCUS_POPUP);
    await driver.press('Escape');
  }
  await driver.waitFor(`document.querySelector(${JSON.stringify(ANY_POPUP)}) === null`, GONE_WAIT_MS).catch(() => undefined);
}

async function measure(driver: Driver, label: string, forceFocus: boolean): Promise<string> {
  const watching = driver.evaluate<Watched>(WATCH);
  await pause(100);
  await openSiteInfo(driver);
  await pause(SETTLE_AFTER_OPEN_MS);
  if (forceFocus) {
    await driver.evaluate(FOCUS_POPUP);
  }
  await driver.evaluate('window.__probeClicking = true');
  await clickOutside(driver, 'page');
  const { samples, events, clickAt } = await watching;
  const appeared = samples.find((sample) => sample.present);
  const appearAt = appeared ? appeared.t : null;
  const at = (offset: number): string => {
    if (appearAt === null) return 'never appeared';
    const sample = samples.find((candidate) => candidate.t >= appearAt + offset);
    return sample ? `${sample.active} inside=${sample.inside}` : 'no sample';
  };
  const gone = clickAt === null ? undefined : samples.find((sample) => sample.t > clickAt && !sample.present);
  const focusouts = events.filter((event) => event.type === 'focusout' && clickAt !== null && event.t >= clickAt - 50);
  return `${label} appearAt=${appearAt}ms clickAt=${clickAt}ms activeElement: ${MARKS_MS.map((offset) => `+${offset}ms ${at(offset)}`).join(' ; ')} focusout(after click-50ms): ${focusouts.length === 0 ? 'no' : focusouts.map((event) => `${event.t}ms ${event.target}`).join(', ')} removed: ${gone && clickAt !== null ? `yes, ${gone.t - clickAt}ms after the click` : 'no, still present at the end'} events: ${events.map((event) => `${event.t}ms ${event.type} ${event.target}`).join(' ; ')}`;
}

const scenario: Scenario = {
  name: 'probe: site info popup focus after a real open',
  spec: '080',
  run: async (driver) => {
    const reports: string[] = [];
    await withAddressInTabBar(driver, async () => {
      await inPlacement(driver, 'left', async () => {
        reports.push(await measure(driver, 'M1 real open, outside click without FOCUS_POPUP', false));
        await clear(driver);
        await driver.evaluate('window.__probeClicking = false');
        reports.push(await measure(driver, 'M2 real open, outside click with FOCUS_POPUP', true));
        await clear(driver);
      });
    });
    throw new Error(`PROBE ${reports.join(' ==== ')}`);
  },
};

export default scenario;
