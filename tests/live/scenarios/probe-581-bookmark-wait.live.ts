import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { ANY_POPUP, closePopup, inPlacement, openBookmark } from './addressPopups.js';
import type { Rect } from './addressPopups.js';
import { WAIT_LIMIT_MS } from './popupGone.js';
import { clickOutside } from './popupWindows.js';
import { systemClock, waitForPopupOpen } from './waits.js';

interface ClassChange { atMs: number; classes: string[]; }
interface Sample { atMs: number; present: boolean; opacity: number; classes: string[]; }
interface Snapshot {
  present: boolean;
  msFromOpen: number | null;
  active: string | null;
  classes: string[];
  opacity: number;
  animations: Array<{ name: string; state: string }>;
  rect: Rect | null;
}

interface ClickRecord { atMs: number; trusted: boolean; target: string; snapshot: Snapshot; }
interface Trace {
  openedAtMs: number | null;
  events: ClassChange[];
  clicks: ClickRecord[];
  samples: Sample[];
  removedAtMs: number | null;
}
interface AttemptTrace { attempt: number; signal: Snapshot; trace: Trace; }
interface AttemptResult { attempt: AttemptTrace; cleaned: boolean; }
const ATTEMPTS = 3;
const SAMPLE_MS = 50;
const WATCH_MS = 2200;
const CLEANUP_WAIT_MS = 1500;
const EXIT = 'button-popup-exit';

const SETUP = `(() => {
  const SELECTOR = ${JSON.stringify(ANY_POPUP)};
  const round = (value) => Math.round(value * 10) / 10;
  const classes = (element) => (element ? [...element.classList] : []);
  const describe = (element) => (element
    ? element.tagName.toLowerCase() + (element.id ? '#' + element.id : '') + (element.classList.length ? '.' + [...element.classList].slice(0, 3).join('.') : '')
    : 'none');
  const find = () => document.querySelector(SELECTOR);
  if (!window.__vivarcdiProbe581) {
    const q = { openedAt: null, events: [], clicks: [], samples: [], removedAt: null, armed: false, last: '', present: false, timer: null, deadline: Infinity };
    const read = () => {
      const popup = find();
      if (!popup) return { present: false, msFromOpen: null, active: null, classes: [], opacity: 0, animations: [], rect: null };
      const box = popup.getBoundingClientRect();
      return {
        present: true,
        msFromOpen: q.openedAt === null ? null : round(performance.now() - q.openedAt),
        active: describe(document.activeElement),
        classes: classes(popup),
        opacity: Number(getComputedStyle(popup).opacity),
        animations: popup.getAnimations().map((animation) => ({ name: animation.transitionProperty || animation.animationName || 'unknown', state: animation.playState })),
        rect: { left: round(box.left), top: round(box.top), right: round(box.right), bottom: round(box.bottom) },
      };
    };
    const note = () => {
      const popup = find();
      if (popup && q.openedAt === null) q.openedAt = round(performance.now());
      if (!popup && q.present && q.removedAt === null) q.removedAt = round(performance.now());
      q.present = Boolean(popup);
      if (!popup) return;
      const signature = classes(popup).join('|');
      if (signature !== q.last) { q.last = signature; q.events.push({ atMs: round(performance.now()), classes: classes(popup) }); }
    };
    new MutationObserver(note).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    const record = (type) => (event) => {
      if (q.armed) q.clicks.push({ atMs: round(performance.now()), trusted: event.isTrusted === true, target: describe(event.target), snapshot: read() });
    };
    for (const type of ${JSON.stringify(['pointerdown', 'mousedown', 'click'])}) document.addEventListener(type, record(type), true);
    q.reset = () => {
      if (q.timer !== null) clearInterval(q.timer);
      Object.assign(q, { openedAt: null, events: [], clicks: [], samples: [], removedAt: null, armed: false, last: '', present: Boolean(find()), timer: null, deadline: Infinity });
      return true;
    };
    q.arm = () => { q.armed = true; return true; };
    q.snapshot = read;
    q.start = (maxMs) => {
      q.deadline = performance.now() + maxMs;
      const sample = () => {
        const popup = find();
        q.samples.push({ atMs: round(performance.now()), present: Boolean(popup), opacity: popup ? Number(getComputedStyle(popup).opacity) : 0, classes: classes(popup) });
        if (popup && performance.now() < q.deadline) return;
        clearInterval(q.timer); q.timer = null;
      };
      q.timer = setInterval(sample, ${SAMPLE_MS});
      sample();
      return true;
    };
    q.done = () => !find() || performance.now() >= q.deadline;
    q.trace = () => ({ openedAtMs: q.openedAt, events: q.events, clicks: q.clicks, samples: q.samples, removedAtMs: q.removedAt });
    window.__vivarcdiProbe581 = q;
  }
  return window.__vivarcdiProbe581.reset();
})()`;

const ARM = 'window.__vivarcdiProbe581.arm()';
const SNAPSHOT = 'window.__vivarcdiProbe581.snapshot()';
const TRACE = 'window.__vivarcdiProbe581.trace()';
const START = `window.__vivarcdiProbe581.start(${WATCH_MS})`;
const DONE = 'window.__vivarcdiProbe581.done()';
const OPACITY_AFTER_FRAME = `new Promise((resolve) => requestAnimationFrame(() => {
  const popup = document.querySelector(${JSON.stringify(ANY_POPUP)});
  resolve(popup === null ? 0 : Number(getComputedStyle(popup).opacity));
}))`;

function opacityAfterFrame(driver: Driver): Promise<number> {
  return driver.evaluate<number>(OPACITY_AFTER_FRAME);
}

function popupGone(driver: Driver, waitMs = WAIT_LIMIT_MS): Promise<boolean> {
  return driver.waitFor(`document.querySelector(${JSON.stringify(ANY_POPUP)}) === null`, waitMs).then(() => true, () => false);
}

async function ensureClosed(driver: Driver): Promise<boolean> {
  if (await popupGone(driver, CLEANUP_WAIT_MS)) return true;
  await closePopup(driver).catch(() => undefined);
  if (await popupGone(driver, CLEANUP_WAIT_MS)) return true;
  await clickOutside(driver, 'strip').catch(() => undefined);
  return popupGone(driver, CLEANUP_WAIT_MS);
}

function relative(open: number | null, at: number | null | undefined): string {
  if (open === null || at === null || at === undefined) return 'not seen';
  return `${Math.round(at - open)} ms`;
}
function snapshotText(snapshot: Snapshot): string {
  const rect = snapshot.rect;
  const where = rect === null ? 'none' : `${rect.left},${rect.top},${rect.right},${rect.bottom}`;
  const animations = snapshot.animations.map((animation) => `${animation.name} ${animation.state}`).join(', ');
  return `opacity ${snapshot.opacity}, classes [${snapshot.classes.join(' ')}], animations [${animations}], active ${snapshot.active ?? 'none'}, rect ${where}`;
}

function signalText(signal: Snapshot): string {
  return `signal after ${relative(0, signal.msFromOpen)} (${snapshotText(signal)})`;
}

function pressText(trace: Trace): string {
  const press = trace.clicks.find((record) => record.trusted);
  return press === undefined ? 'press not seen' : `press after ${relative(trace.openedAtMs, press.atMs)} on ${press.target} (${snapshotText(press.snapshot)})`;
}
function exitText(trace: Trace): string {
  const exit = trace.events.find((event) => event.classes.some((name) => name.startsWith(EXIT)));
  return exit === undefined ? 'exit class not seen' : `first exit class at ${relative(trace.openedAtMs, exit.atMs)}`;
}

function removalText(trace: Trace): string {
  return trace.removedAtMs === null ? 'not removed within the watch' : `removed at ${relative(trace.openedAtMs, trace.removedAtMs)}`;
}

function lastText(trace: Trace): string {
  const last = trace.samples[trace.samples.length - 1];
  return last === undefined ? 'no sample' : `last sample ${last.present ? 'present' : 'gone'} opacity ${last.opacity} classes [${last.classes.join(' ')}]`;
}

function summary({ attempt, signal, trace }: AttemptTrace): string {
  return [`#${attempt}`, signalText(signal), pressText(trace), exitText(trace), removalText(trace), lastText(trace)].join('; ');
}

async function oneAttempt(driver: Driver, attempt: number): Promise<AttemptResult> {
  await driver.evaluate<boolean>(SETUP);
  if (!(await popupGone(driver, CLEANUP_WAIT_MS)) && !(await ensureClosed(driver))) {
    throw new Error(`attempt ${attempt}: a popup was already open and did not close before the bookmark popup was opened`);
  }
  await openBookmark(driver);
  await waitForPopupOpen(() => opacityAfterFrame(driver), systemClock, WAIT_LIMIT_MS, (limitMs) => `the bookmark popup did not reach opacity 1 within ${limitMs} ms`);
  const signal = await driver.evaluate<Snapshot>(SNAPSHOT);
  await driver.evaluate<boolean>(ARM);
  await driver.evaluate<boolean>(START);
  await clickOutside(driver, 'page');
  await driver.waitFor(DONE, WATCH_MS + CLEANUP_WAIT_MS).catch(() => undefined);
  const trace = await driver.evaluate<Trace>(TRACE);
  const cleaned = trace.removedAtMs !== null || (await ensureClosed(driver));
  return { attempt: { attempt, signal, trace }, cleaned };
}

const scenario: Scenario = {
  name: 'probe: 581 bookmark wait trace',
  spec: '080',
  run: async (driver) => {
    await withAddressInTabBar(driver, async () => {
      await inPlacement(driver, 'left', async () => {
        const lines: string[] = [];
        for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
          const result = await oneAttempt(driver, attempt);
          lines.push(summary(result.attempt));
          if (!result.cleaned) break;
        }
        throw new Error(`PROBE581 ${lines.join('  ====  ')}`);
      });
    });
  },
};

export default scenario;
