import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { ANY_POPUP, FOCUS_POPUP, closePopup, hoverNarrowBar, inPlacement, scrollColumn, settle, withLongList } from './addressPopups.js';
import { openSiteInfo } from './siteInfo.js';

const WATCH_MS = 1500;
const SAMPLE_MS = 10;
const ATTEMPTS = 2;
const OFFSET = 30;

interface EventRecord { at: number; type: string; target: string; key?: string; }
interface ClassRecord { at: number; classes: string; }
interface SampleRecord { at: number; present: boolean; opacity: string | null; active: string; inside: boolean; }
interface KeydownRecord { at: number; preventedAtCapture: boolean; preventedAfter?: boolean; }
interface Trace { events: EventRecord[]; classes: ClassRecord[]; samples: SampleRecord[]; keydown: KeydownRecord | null; }

function describeJs(): string {
  return `(element) => {
    if (!element) return 'null';
    const label = [element.tagName];
    if (element.id) label.push('#' + element.id);
    const cls = String(element.className || '').replace('SiteInfo button-popup button-popup-align-start button-popup-pos-below button-popup-addressfield', 'SI-popup');
    if (cls) label.push('.' + cls.slice(0, 50));
    return label.join('');
  }`;
}

function watch(anyPopup: string): string {
  return `new Promise((resolve) => {
    const origin = performance.timeOrigin;
    const now = () => Math.round(origin + performance.now());
    const describe = ${describeJs()};
    const log = { events: [], classes: [], samples: [], keydown: null };
    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      log.keydown = { at: now(), preventedAtCapture: event.defaultPrevented, event };
      setTimeout(() => { if (log.keydown) { log.keydown.preventedAfter = event.defaultPrevented; } }, 0);
    }, true);
    const popup0 = document.querySelector(${JSON.stringify(anyPopup)});
    if (popup0) {
      new MutationObserver(() => log.classes.push({ at: now(), classes: String(popup0.className) })).observe(popup0, { attributes: true, attributeFilter: ['class'] });
    }
    const started = now();
    const timer = setInterval(() => {
      const popup = document.querySelector(${JSON.stringify(anyPopup)});
      log.samples.push({
        at: now(),
        present: popup !== null,
        opacity: popup ? Number(getComputedStyle(popup).opacity).toFixed(2) : null,
        active: describe(document.activeElement),
        inside: popup !== null && popup.contains(document.activeElement),
      });
      if (now() - started >= ${WATCH_MS}) { clearInterval(timer); if (log.keydown) delete log.keydown.event; resolve(log); }
    }, ${SAMPLE_MS});
  })`;
}

function summarize(label: string, before: string, log: Trace): string {
  const kd = log.keydown;
  const at: number | null = kd ? kd.at : null;
  const rel = (t: number | null): string => (t == null || at == null ? 'n/a' : `${t - at}ms`);
  const firstExit = log.classes.find((c) => /button-popup-exit/.test(c.classes));
  const gone = log.samples.find((s) => at != null && s.at > at && !s.present);
  const first = log.samples[0];
  const last = log.samples[log.samples.length - 1];
  const atOffset = (offset: number): string => {
    if (at == null) return 'no-kd';
    const s = log.samples.find((x) => x.at >= at + offset);
    return s ? `present=${s.present} op=${s.opacity} act=${s.active} inside=${s.inside}` : 'no-sample';
  };
  return `${label} before=${before} start=${first === undefined ? 'none' : first.active} `
    + `keydown=${kd ? `yes preventedCapture=${kd.preventedAtCapture} preventedAfter=${kd.preventedAfter}` : 'NO-KEYDOWN'} `
    + `firstExit=${firstExit === undefined ? 'none' : rel(firstExit.at)} gone=${gone === undefined ? 'no' : rel(gone.at)} `
    + `samples@+0/50/200/500/1000=[${[0, 50, 200, 500, 1000].map((o) => atOffset(o)).join(' ; ')}] `
    + `end=${last === undefined ? 'none' : `present=${last.present} act=${last.active}`}`;
}

const scenario: Scenario = {
  name: 'probe: 574 escape after scroll trace',
  spec: '080',
  run: async (driver) => {
    const reports: string[] = [];
    await withLongList(driver, async () => {
      await withAddressInTabBar(driver, async () => {
        await inPlacement(driver, 'left', async () => {
          for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
            await scrollColumn(driver, OFFSET);
            await hoverNarrowBar(driver);
            await settle(driver);
            await openSiteInfo(driver);
            await settle(driver);
            const before = await driver.evaluate<string>(`(() => { const e = document.activeElement; return e ? e.tagName + (e.className ? '.' + String(e.className).slice(0, 40) : '') : 'null'; })()`);
            const watching = driver.evaluate<Trace>(watch(ANY_POPUP));
            await new Promise((resolve) => setTimeout(resolve, 80));
            await driver.evaluate(FOCUS_POPUP);
            await driver.press('Escape');
            const log = await watching;
            reports.push(summarize(`A${attempt}`, before, log));
            await closePopup(driver).catch(() => undefined);
            await driver.waitFor(`document.querySelector(${JSON.stringify(ANY_POPUP)}) === null`, 2000).catch(() => undefined);
          }
        });
      });
    });
    throw new Error(`PROBE574S ${reports.join('  ====  ')}`);
  },
};

export default scenario;
