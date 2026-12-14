import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { ANY_POPUP, FOCUS_POPUP, inPlacement, settle } from './addressPopups.js';
import { openSiteInfo } from './siteInfo.js';

const WATCH_MS = 2200;
const SAMPLE_MS = 10;
const ATTEMPTS = 4;

function desc(element: Element | null): string {
  if (!element) return 'null';
  const label = [element.tagName];
  if (element.id) label.push('#' + element.id);
  const cls = String(element.className || '').replace('SiteInfo button-popup button-popup-align-start button-popup-pos-below button-popup-addressfield', 'SI-popup');
  if (cls) label.push('.' + cls.slice(0, 60));
  return label.join('');
}

function watch(anyPopup: string, button: string): string {
  return `new Promise((resolve) => {
    const origin = performance.timeOrigin;
    const now = () => Math.round(origin + performance.now());
    const log = { events: [], samples: [], removals: [], keydown: null };
    const button = document.querySelector(${JSON.stringify(button)});
    const describe = ${desc.toString()};
    const capture = (event) => log.events.push({ at: now(), type: event.type, target: describe(event.target), trusted: event.isTrusted === true, key: event.key });
    for (const type of ['pointerdown','mousedown','mouseup','click']) {
      if (button) button.addEventListener(type, capture, true);
    }
    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      log.keydown = { at: now(), preventedAtCapture: event.defaultPrevented, event };
      log.events.push({ at: now(), type: 'keydown', target: describe(event.target), trusted: event.isTrusted === true, key: event.key });
      setTimeout(() => { if (log.keydown) log.keydown.preventedAfterTask = event.defaultPrevented; }, 0);
    }, true);
    const popup0 = document.querySelector(${JSON.stringify(anyPopup)});
    if (popup0) {
      new MutationObserver(() => log.events.push({ at: now(), type: 'class', target: describe(popup0), key: popup0.className })).observe(popup0, { attributes: true, attributeFilter: ['class'] });
    }
    new MutationObserver((records) => {
      for (const r of records) for (const n of r.removedNodes) if (n.nodeType === 1 && (n.matches('.button-popup') || n.querySelector('.button-popup'))) log.removals.push({ at: now(), node: describe(n) });
    }).observe(document.documentElement, { childList: true, subtree: true });
    const started = now();
    const timer = setInterval(() => {
      const popup = document.querySelector(${JSON.stringify(anyPopup)});
      log.samples.push({
        at: now(),
        present: popup !== null,
        opacity: popup ? Number(getComputedStyle(popup).opacity).toFixed(2) : null,
        className: popup ? String(popup.className).replace('SiteInfo button-popup button-popup-align-start button-popup-pos-below button-popup-addressfield', 'SI-popup') : null,
        active: describe(document.activeElement),
        inside: popup !== null && popup.contains(document.activeElement),
      });
      if (now() - started >= ${WATCH_MS}) { clearInterval(timer); if (log.keydown) delete log.keydown.event; resolve(log); }
    }, ${SAMPLE_MS});
  })`;
}

interface EventRecord {
  at: number;
  type: string;
  target: string;
  trusted: boolean;
  key?: string;
}

interface SampleRecord {
  at: number;
  present: boolean;
  opacity: string | null;
  className: string | null;
  active: string;
  inside: boolean;
}

interface KeydownRecord {
  at: number;
  preventedAtCapture: boolean;
  preventedAfterTask?: boolean;
  event?: unknown;
}

interface Trace {
  events: EventRecord[];
  samples: SampleRecord[];
  removals: Array<{ at: number; node: string }>;
  keydown: KeydownRecord | null;
}

function summarize(label: string, activeBefore: string, log: Trace): string {
  const kd = log.keydown;
  const at: number | null = kd ? kd.at : null;
  const rel = (t: number | null): string => (t == null || at == null ? 'n/a' : `${t - at}ms`);
  const presses = log.events.filter((e) => ['pointerdown', 'mousedown', 'click'].includes(e.type));
  const classChanges = log.events.filter((e) => e.type === 'class');
  const firstExit = classChanges.find((e) => /button-popup-exit/.test(String(e.key)));
  const gone = log.samples.find((s) => at != null && s.at > at && !s.present);
  const opAt = (offset: number): string => {
    if (at == null) return 'no-kd';
    const s = log.samples.find((x) => x.at >= at + offset);
    return s ? `op=${s.opacity} act=${s.active} inside=${s.inside}` : 'no-sample';
  };
  return `${label} before=${activeBefore} keydown=${kd ? `yes t=${at} preventedCapture=${kd.preventedAtCapture} preventedAfter=${kd.preventedAfterTask}` : 'NO-KEYDOWN-IN-WINDOW'} `
    + `presses=[${presses.map((c) => `${rel(c.at)} ${c.type} trusted=${c.trusted}`).join(', ')}] `
    + `classes=[${classChanges.map((c) => `${rel(c.at)} ${String(c.key)}`).join(' | ')}] `
    + `firstExit=${firstExit ? rel(firstExit.at) : 'none'} gone=${gone ? rel(gone.at) : 'no'} `
    + `op@+0/10/20/50/200=[${[0, 10, 20, 50, 200].map((o) => opAt(o)).join(' ; ')}]`;
}

const scenario: Scenario = {
  name: 'probe: 574 escape trace',
  spec: '080',
  run: async (driver) => {
    const reports: string[] = [];
    await withAddressInTabBar(driver, async () => {
      await inPlacement(driver, 'left', async () => {
        for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
          await openSiteInfo(driver);
          await settle(driver);
          const watching = driver.evaluate<Trace>(watch(ANY_POPUP, driver.selector('siteInfoButton')));
          await new Promise((resolve) => setTimeout(resolve, 80));
          await driver.evaluate(FOCUS_POPUP);
          const activeBefore = await driver.evaluate<string>(`(() => { const e = document.activeElement; return e ? e.tagName + (e.id ? '#' + e.id : '') + (e.className ? '.' + String(e.className).slice(0, 40) : '') : 'null'; })()`);
          await driver.press('Escape');
          const log = await watching;
          reports.push(summarize(`A${attempt}`, activeBefore, log));
          await new Promise((resolve) => setTimeout(resolve, 300));
          await driver.evaluate(`(() => { const p = document.querySelector(${JSON.stringify(ANY_POPUP)}); if (p) { document.querySelector(${JSON.stringify(driver.selector('siteInfoButton'))})?.click(); } return true; })()`).catch(() => undefined);
          await driver.waitFor(`document.querySelector(${JSON.stringify(ANY_POPUP)}) === null`, 3000).catch(() => undefined);
        }
      });
    });
    throw new Error(`PROBE574 ${reports.join('  ====  ')}`);
  },
};

export default scenario;
