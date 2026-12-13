import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { ANY_POPUP, inPlacement } from './addressPopups.js';
import { CLOSINGS, closeAndWatch } from './popupGone.js';
import { popupsIn } from './siteInfo.js';

const SAMPLE_MS = 10;
const WATCH_MS = 2200;
const PROBE_SELECTOR = 'div.SiteInfo';

const INSTALL = `(() => {
  const origin = performance.timeOrigin;
  const stamp = () => Math.round(origin + performance.now());
  const describe = (element) => element ? element.tagName + '#' + element.id + '.' + String(element.className).slice(0, 40) : 'null';
  const log = { events: [], samples: [], removals: [], before: null, after: null };
  window.__probeLog = log;
  for (const type of ['pointerdown', 'mousedown', 'mouseup', 'click', 'keydown', 'focusin', 'focusout']) {
    addEventListener(type, (event) => {
      log.events.push({ at: stamp(), type, target: describe(event.target), key: event.key, x: event.clientX, y: event.clientY });
    }, true);
  }
  new MutationObserver((records) => {
    for (const record of records) for (const node of record.removedNodes) if (node.nodeType === 1 && (node.matches('.button-popup') || node.querySelector('.button-popup'))) log.removals.push({ at: stamp(), node: describe(node) });
  }).observe(document.documentElement, { childList: true, subtree: true });
  const read = () => ({
    at: stamp(),
    anyPopup: document.querySelector(${JSON.stringify(ANY_POPUP)}) !== null,
    siteInfo: document.querySelector(${JSON.stringify(PROBE_SELECTOR)}) !== null,
    classes: (document.querySelector(${JSON.stringify(ANY_POPUP)}) || {}).className ?? null,
    active: describe(document.activeElement),
  });
  window.__probeRead = read;
  window.__probeTimer = setInterval(() => { log.samples.push(read()); }, ${SAMPLE_MS});
  return true;
})()`;

const COLLECT = `(() => { clearInterval(window.__probeTimer); return window.__probeLog; })()`;

interface Log {
  events: Array<{ at: number; type: string; target: string; key?: string; x?: number; y?: number }>;
  samples: Array<{ at: number; anyPopup: boolean; siteInfo: boolean; classes: string | null; active: string }>;
  removals: Array<{ at: number; node: string }>;
}

interface Measured {
  label: string;
  startedAt: number;
  gap: number;
  result: { gone: boolean; elapsedMs: number };
  before: unknown;
  after: unknown;
}

function summarize(measured: Measured, log: Log): string {
  const { label, startedAt, gap, result, before, after } = measured;
  const rel = (at: number): number => at - startedAt;
  const firstAny = log.samples.find((sample) => sample.at >= startedAt && !sample.anyPopup);
  const firstSite = log.samples.find((sample) => sample.at >= startedAt && !sample.siteInfo);
  const diverge = log.samples.filter((sample) => sample.at >= startedAt && sample.anyPopup !== sample.siteInfo);
  const series = log.samples
    .filter((sample) => sample.at >= startedAt - 20)
    .filter((sample, index, all) => index === 0 || sample.anyPopup !== all[index - 1]!.anyPopup || sample.siteInfo !== all[index - 1]!.siteInfo || sample.active !== all[index - 1]!.active || sample.classes !== all[index - 1]!.classes)
    .map((sample) => `${rel(sample.at)}ms any=${sample.anyPopup} siteInfo=${sample.siteInfo} active=${sample.active} classes=[${(sample.classes ?? '').replace('SiteInfo button-popup button-popup-align-start button-popup-pos-below button-popup-addressfield', '')}]`);
  const events = log.events.filter((event) => event.at >= startedAt - 20).map((event) => `${rel(event.at)}ms ${event.type} ${event.target}${event.key ? ' key=' + event.key : ''}${event.x === undefined || Number.isNaN(event.x) ? '' : ` (${event.x},${event.y})`}`);
  return `${label} openedToGesture=${gap}ms closeAndWatch={gone:${result.gone},elapsedMs:${result.elapsedMs}} before=${JSON.stringify(before)} after=${JSON.stringify(after)} firstGoneByAnyPopupSelector=${firstAny ? rel(firstAny.at) : 'never'}ms firstGoneBySiteInfoSelector=${firstSite ? rel(firstSite.at) : 'never'}ms diverging samples=${diverge.length}${diverge.length > 0 ? ` (first at ${rel(diverge[0]!.at)}ms, last at ${rel(diverge[diverge.length - 1]!.at)}ms)` : ''} removedNodes=[${log.removals.filter((removal) => removal.at >= startedAt).map((removal) => `${rel(removal.at)}ms ${removal.node}`).join(' ; ')}] events=[${events.join(' ; ')}] series=[${series.join(' | ')}]`;
}

const scenario: Scenario = {
  name: 'probe: closeAndWatch removal path',
  spec: '080',
  run: async (driver) => {
    const reports: string[] = [];
    await withAddressInTabBar(driver, async () => {
      await inPlacement(driver, 'left', async () => {
        const [, open] = popupsIn('left')[0]!;
        for (const closing of CLOSINGS) {
          await open(driver);
          await driver.evaluate(INSTALL);
          const openedAt = Date.now();
          const before = await driver.evaluate('window.__probeRead()');
          const startedAt = Date.now();
          const result = await closeAndWatch(driver, closing);
          const after = await driver.evaluate('window.__probeRead()');
          await new Promise((resolve) => setTimeout(resolve, WATCH_MS - result.elapsedMs > 0 ? Math.min(WATCH_MS - result.elapsedMs, 800) : 0));
          const log = await driver.evaluate<Log>(COLLECT);
          reports.push(summarize({ label: `P ${closing}`, startedAt, gap: startedAt - openedAt, result, before, after }, log));
        }
      });
    });
    throw new Error(`PROBE ${reports.join(' ==== ')}`);
  },
};

export default scenario;
