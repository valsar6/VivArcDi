import type { Driver, Point } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { ANY_POPUP, closePopup, inPlacement, openBookmark } from './addressPopups.js';
import { CLOSE_LIMIT_MS, WAIT_LIMIT_MS } from './popupGone.js';
import { clickOutside } from './popupWindows.js';
import { openSiteInfo } from './siteInfo.js';
import { systemClock, waitForPopupOpen } from './waits.js';

type Gesture = 'strip' | 'page';
type Kind = 'site info' | 'bookmark';

interface Case {
  kind: Kind;
  gesture: Gesture;
}

interface EmptyPoint extends Point {
  hit: string;
}

const GESTURES: readonly Gesture[] = ['strip', 'page'];
const KINDS: readonly Kind[] = ['site info', 'bookmark'];
const GONE_POLL_MS = 5;
const CLOSE_WAIT_MS = 1000;
const SCAN_STEP = 8;
const EDGE = 4;
const INTERACTIVE = '.tab-wrapper, button, input, a, [role="button"]';

const OPACITY_AFTER_FRAME = `new Promise((resolve) => requestAnimationFrame(() => {
  const popup = document.querySelector(${JSON.stringify(ANY_POPUP)});
  resolve(popup === null ? 0 : Number(getComputedStyle(popup).opacity));
}))`;

function watchGone(css: string, limitMs: number): string {
  return `new Promise((resolve) => {
    const gone = () => document.querySelector(${JSON.stringify(css)}) === null;
    if (gone()) { resolve(0); return; }
    const start = performance.now();
    const elapsed = () => Math.round(performance.now() - start);
    const finish = (value) => { observer.disconnect(); clearInterval(timer); clearTimeout(limit); resolve(value); };
    const observer = new MutationObserver(() => { if (gone()) finish(elapsed()); });
    observer.observe(document.documentElement, { childList: true, subtree: true });
    const timer = setInterval(() => { if (gone()) finish(elapsed()); }, ${GONE_POLL_MS});
    const limit = setTimeout(() => finish(gone() ? elapsed() : -1), ${limitMs});
  })`;
}

function emptyPoint(stripCss: string, popupCss: string): string {
  return `(() => {
    const strip = document.querySelector(${JSON.stringify(stripCss)});
    const popup = document.querySelector(${JSON.stringify(popupCss)})?.getBoundingClientRect();
    if (!strip || !popup) return { x: -1, y: -1, hit: 'missing' };
    const box = strip.getBoundingClientRect();
    const clear = (x, y) => x < popup.left - ${EDGE} || x > popup.right + ${EDGE} || y < popup.top - ${EDGE} || y > popup.bottom + ${EDGE};
    for (let y = box.top + ${EDGE}; y <= box.bottom - ${EDGE}; y += ${SCAN_STEP}) {
      for (let x = box.left + ${EDGE}; x <= box.right - ${EDGE}; x += ${SCAN_STEP}) {
        if (!clear(x, y)) continue;
        const hit = document.elementFromPoint(x, y);
        if (!hit || !strip.contains(hit) || hit.closest(${JSON.stringify(INTERACTIVE)})) continue;
        const name = hit.tagName.toLowerCase() + (hit.id ? '#' + hit.id : '') + (typeof hit.className === 'string' && hit.className ? '.' + hit.className.split(' ').slice(0, 2).join('.') : '');
        return { x: Math.round(x), y: Math.round(y), hit: name };
      }
    }
    return { x: -1, y: -1, hit: 'no clear point' };
  })()`;
}

async function runCase(driver: Driver, item: Case): Promise<string> {
  await closePopup(driver).catch(() => undefined);
  await driver.waitFor(`document.querySelector(${JSON.stringify(ANY_POPUP)}) === null`, CLOSE_WAIT_MS).catch(() => undefined);
  await (item.kind === 'site info' ? openSiteInfo(driver) : openBookmark(driver));
  await waitForPopupOpen(() => driver.evaluate<number>(OPACITY_AFTER_FRAME), systemClock, WAIT_LIMIT_MS, (limitMs) => `the ${item.kind} popup did not reach opacity 1 within ${limitMs} ms`);
  const watching = driver.evaluate<number>(watchGone(ANY_POPUP, CLOSE_LIMIT_MS));
  const point = await driver.evaluate<EmptyPoint>(emptyPoint(driver.selector('tabStrip'), ANY_POPUP));
  if (item.gesture === 'strip') {
    if (point.x < 0) return `${item.kind} by strip: ${point.hit}`;
    await driver.clickAt({ x: point.x, y: point.y });
  } else {
    await clickOutside(driver, 'page');
  }
  const ms = await watching;
  const outcome = ms < 0 ? `still open after ${CLOSE_LIMIT_MS} ms` : `gone at ${ms} ms`;
  return `${item.kind} by ${item.gesture}: ${point.x}${item.gesture === 'strip' ? `,${point.y} on ${point.hit}` : ''}, ${outcome}`;
}

const scenario: Scenario = {
  name: 'probe: 574 outside click gestures',
  spec: '080',
  run: async (driver) => {
    const lines: string[] = [];
    await withAddressInTabBar(driver, async () => {
      await inPlacement(driver, 'left', async () => {
        for (const kind of KINDS) {
          for (const gesture of GESTURES) {
            lines.push(await runCase(driver, { kind, gesture }));
          }
        }
      });
    });
    throw new Error(`PROBE574G ${lines.join('  ====  ')}`);
  },
};

export default scenario;
