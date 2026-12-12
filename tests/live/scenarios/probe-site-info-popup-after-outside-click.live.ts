import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { ANY_POPUP, FOCUS_POPUP, inPlacement } from './addressPopups.js';
import { openSiteInfo } from './siteInfo.js';
import { clickOutside } from './popupWindows.js';

const SAMPLE_MS = 50;
const WATCH_MS = 6000;
const ENTER_WAIT_MS = 5000;
const ESCAPE_DELAY_MS = 300;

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

const scenario: Scenario = {
  name: 'probe: site info popup after outside click',
  spec: '080',
  run: async (driver) => {
    const reports: string[] = [];
    await withAddressInTabBar(driver, async () => {
      await inPlacement(driver, 'left', async () => {
        for (const where of ['page', 'strip'] as const) {
          await openSiteInfo(driver);
          await driver.waitFor(`(() => { const popup = document.querySelector(${JSON.stringify(ANY_POPUP)}); return popup !== null && popup.classList.contains('enter-done') && Number(getComputedStyle(popup).opacity) >= 0.999; })()`, ENTER_WAIT_MS).catch(() => undefined);
          const atRest = await driver.evaluate<string>(`(() => { const popup = document.querySelector(${JSON.stringify(ANY_POPUP)}); return popup ? popup.className + ' opacity=' + getComputedStyle(popup).opacity : 'none'; })()`);
          await driver.evaluate(FOCUS_POPUP);
          const watching = driver.evaluate<Watched>(WATCH);
          await new Promise((resolve) => setTimeout(resolve, ESCAPE_DELAY_MS));
          await clickOutside(driver, where);
          const { samples, escapeAt, events, marks } = await watching;
          const last = [...samples].reverse().find((sample) => sample.count > 0);
          const gone = samples.find((sample) => sample.t > ESCAPE_DELAY_MS && sample.count === 0);
          reports.push(`${where} atRest=[${atRest}] clickAt=${escapeAt}ms lastPresent=${last ? last.t : 'never'}ms firstGone=${gone ? gone.t : 'never'}ms removedAfterClick=${gone && escapeAt !== null ? gone.t - escapeAt : 'n/a'}ms events: ${events.map((event) => `${event.t}ms ${event.type} ${event.target} (${event.x},${event.y})`).join(' ; ')} classMarks: ${marks.map((mark) => `${mark.t}ms ${mark.classes}`).join(' ; ')} changes: ${changes(samples).join(' | ')}`);
          if (!gone) {
            await driver.evaluate(FOCUS_POPUP);
            await driver.press('Escape');
          }
        }
      });
    });
    throw new Error(`PROBE ${reports.join(' ==== ')}`);
  },
};

export default scenario;
