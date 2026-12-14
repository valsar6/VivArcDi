import type { Driver } from '../../../scripts/live/Driver.js';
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

interface Point {
  hit: string;
  insidePopup: boolean;
}

const GESTURES: readonly Gesture[] = ['strip', 'page'];
const KINDS: readonly Kind[] = ['site info', 'bookmark'];
const GONE_POLL_MS = 5;
const CLOSE_WAIT_MS = 1000;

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

function pointAt(where: string, popup: string): string {
  return `(() => {
    const target = document.querySelector(${JSON.stringify(where)});
    const box = target?.getBoundingClientRect();
    if (!target || !box) return { hit: 'missing', insidePopup: false };
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    const hit = document.elementFromPoint(x, y);
    const name = hit
      ? hit.tagName.toLowerCase() + (hit.id ? '#' + hit.id : '') + (typeof hit.className === 'string' && hit.className ? '.' + hit.className.split(' ').slice(0, 2).join('.') : '')
      : 'none';
    const p = document.querySelector(${JSON.stringify(popup)})?.getBoundingClientRect();
    const insidePopup = p ? x >= p.left && x <= p.right && y >= p.top && y <= p.bottom : false;
    return { hit: name, insidePopup };
  })()`;
}

async function runCase(driver: Driver, item: Case): Promise<string> {
  await closePopup(driver).catch(() => undefined);
  await driver.waitFor(`document.querySelector(${JSON.stringify(ANY_POPUP)}) === null`, CLOSE_WAIT_MS).catch(() => undefined);
  await (item.kind === 'site info' ? openSiteInfo(driver) : openBookmark(driver));
  await waitForPopupOpen(() => driver.evaluate<number>(OPACITY_AFTER_FRAME), systemClock, WAIT_LIMIT_MS, (limitMs) => `the ${item.kind} popup did not reach opacity 1 within ${limitMs} ms`);
  const where = driver.selector(item.gesture === 'strip' ? 'tabStrip' : 'webviewContainer');
  const point = await driver.evaluate<Point>(pointAt(where, ANY_POPUP));
  const watching = driver.evaluate<number>(watchGone(ANY_POPUP, CLOSE_LIMIT_MS));
  await clickOutside(driver, item.gesture);
  const ms = await watching;
  const outcome = ms < 0 ? `still open after ${CLOSE_LIMIT_MS} ms` : `gone at ${ms} ms`;
  return `${item.kind} by ${item.gesture}: hit ${point.hit}${point.insidePopup ? ' inside the popup' : ''}, ${outcome}`;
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
