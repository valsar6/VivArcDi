import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { ANY_POPUP, FOCUS_POPUP, inPlacement } from './addressPopups.js';
import { openSiteInfo } from './siteInfo.js';
import { clickOutside } from './popupWindows.js';

const SAMPLE_MS = 50;
const WATCH_MS = 5000;
const ENTER_WAIT_MS = 5000;
const GONE_WAIT_MS = 3000;

const WATCH = `new Promise((resolve) => {
  const started = performance.now();
  const samples = [];
  const read = () => {
    const popups = document.querySelectorAll(${JSON.stringify(ANY_POPUP)});
    const popup = popups[0] ?? null;
    const rect = popup ? popup.getBoundingClientRect() : null;
    return {
      t: Math.round(performance.now() - started),
      count: popups.length,
      classes: popup ? popup.className : null,
      opacity: popup ? getComputedStyle(popup).opacity : null,
      rect: rect ? [Math.round(rect.left), Math.round(rect.top), Math.round(rect.width), Math.round(rect.height)] : null,
      focus: document.activeElement ? document.activeElement.tagName : null,
    };
  };
  const marks = [];
  let escapeAt = null;
  const events = [];
  for (const type of ['pointerdown', 'mousedown', 'mouseup', 'click', 'focusout']) {
    addEventListener(type, (event) => {
      const target = event.target;
      if (escapeAt === null && type === 'pointerdown') escapeAt = Math.round(performance.now() - started);
      events.push({ t: Math.round(performance.now() - started), type, target: target && target.tagName ? target.tagName + '.' + String(target.className).slice(0, 40) : String(target), x: event.clientX, y: event.clientY });
    }, true);
  }
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === 'attributes' && record.attributeName === 'class') marks.push({ t: Math.round(performance.now() - started), classes: record.target.className });
    }
  });
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'], subtree: true });
  const timer = setInterval(() => {
    samples.push(read());
    if (performance.now() - started >= ${WATCH_MS}) { clearInterval(timer); observer.disconnect(); resolve({ samples, escapeAt, events, marks: marks.filter((mark) => /button-popup/.test(mark.classes)) }); }
  }, ${SAMPLE_MS});
})`;

interface Watched {
  samples: Sample[];
  escapeAt: number | null;
  events: Array<{ t: number; type: string; target: string; x: number; y: number }>;
  marks: Array<{ t: number; classes: string }>;
}

interface Sample {
  t: number;
  count: number;
  classes: string | null;
  opacity: string | null;
  rect: number[] | null;
  focus: string | null;
}

function changes(samples: Sample[]): string[] {
  const lines: string[] = [];
  let last = '';
  for (const sample of samples) {
    const { t, ...rest } = sample;
    const key = JSON.stringify(rest);
    if (key !== last) {
      lines.push(`${t}ms ${key}`);
      last = key;
    }
  }
  return lines;
}

const SETTLED = `(() => { const popup = document.querySelector(${JSON.stringify(ANY_POPUP)}); return popup !== null && popup.classList.contains('enter-done') && Number(getComputedStyle(popup).opacity) >= 0.999; })()`;
const STATE = `(() => { const popup = document.querySelector(${JSON.stringify(ANY_POPUP)}); return popup ? popup.className + ' opacity=' + getComputedStyle(popup).opacity : 'none'; })()`;

async function settled(driver: Driver): Promise<string> {
  await driver.waitFor(SETTLED, ENTER_WAIT_MS).catch(() => undefined);
  return driver.evaluate<string>(STATE);
}

async function clear(driver: Driver): Promise<void> {
  if ((await driver.evaluate<string>(STATE)) !== 'none') {
    await driver.evaluate(FOCUS_POPUP);
    await driver.press('Escape');
  }
  await driver.waitFor(`document.querySelector(${JSON.stringify(ANY_POPUP)}) === null`, GONE_WAIT_MS).catch(() => undefined);
}

async function observeClick(driver: Driver, label: string, before: string, delayMs: number): Promise<string> {
  await driver.evaluate(FOCUS_POPUP);
  const watching = driver.evaluate<Watched>(WATCH);
  await new Promise((resolve) => setTimeout(resolve, delayMs));
  await clickOutside(driver, 'page');
  const { samples, escapeAt, events, marks } = await watching;
  const last = [...samples].reverse().find((sample) => sample.count > 0);
  const gone = samples.find((sample) => sample.t > 0 && sample.count === 0);
  return `${label} before=[${before}] clickAt=${escapeAt}ms lastPresent=${last ? last.t : 'never'}ms firstGone=${gone ? gone.t : 'never'}ms removedAfterClick=${gone && escapeAt !== null ? gone.t - escapeAt : 'still present'}ms events: ${events.map((event) => `${event.t}ms ${event.type} ${event.target}`).join(' ; ')} classMarks: ${marks.map((mark) => `${mark.t}ms ${mark.classes.replace('SiteInfo button-popup button-popup-align-start button-popup-pos-below button-popup-addressfield', '')}`).join(' ; ')} changes: ${changes(samples).map((line) => line.replace(/SiteInfo button-popup button-popup-align-start button-popup-pos-below button-popup-addressfield/g, '')).join(' | ')}`;
}

const scenario: Scenario = {
  name: 'probe: site info popup after outside click, three variants',
  spec: '080',
  run: async (driver) => {
    const reports: string[] = [];
    await withAddressInTabBar(driver, async () => {
      await inPlacement(driver, 'left', async () => {
        await openSiteInfo(driver);
        reports.push(await observeClick(driver, 'V1 click at 150ms, no wait', await driver.evaluate<string>(STATE), 150));
        await clear(driver);

        await openSiteInfo(driver);
        await settled(driver);
        await driver.evaluate(FOCUS_POPUP);
        await driver.press('Escape');
        await driver.waitFor(`document.querySelector(${JSON.stringify(ANY_POPUP)}) === null`, GONE_WAIT_MS).catch(() => undefined);
        await openSiteInfo(driver);
        reports.push(await observeClick(driver, 'V2 reopened after Escape, settled', await settled(driver), 300));
        await clear(driver);

        await openSiteInfo(driver);
        reports.push(await observeClick(driver, 'V3 first open, settled', await settled(driver), 300));
        await clear(driver);
      });
    });
    throw new Error(`PROBE ${reports.join(' ==== ')}`);
  },
};

export default scenario;
