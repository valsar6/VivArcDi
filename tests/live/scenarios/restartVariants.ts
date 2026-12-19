import { setTimeout as sleep } from 'node:timers/promises';
import type { Driver } from '../../../scripts/live/Driver.js';

/**
 * Diagnostic helpers of the three restart variants of spec 112 (branch test/112-restart-variants, never merged).
 */

const MARK = 'about:blank#112-restart';
const BOOTED = '[data-vivarcdi-space-header]';
const SAMPLE_MS = 2000;
const PROBE_TIMEOUT_MS = 5000;
const FLUSH_MS = 3000;
const LOAD_WAIT_MS = 15_000;
const MARKER_WIDTH = 80;
const MS_PER_SECOND = 1000;

const PROBE = `JSON.stringify({
  browser: document.querySelector('#browser') !== null,
  body: document.body === null ? -1 : document.body.childElementCount,
  title: document.title,
  booted: document.querySelector(${JSON.stringify(BOOTED)}) !== null,
  markers: Array.isArray(window.__vivarcdiLab) ? window.__vivarcdiLab.map((entry) => String(entry.e).slice(0, ${MARKER_WIDTH})) : null,
  origin: Math.round(performance.timeOrigin),
  nav: (performance.getEntriesByType('navigation')[0] || {}).type || null,
})`;
const TAB_STATE = `chrome.tabs.query({}).then((all) => JSON.stringify(all.map((tab) => ({ pinned: tab.pinned, status: tab.status, url: tab.url || tab.pendingUrl || '' }))))`;
const MARK_LOADED = `chrome.tabs.query({ pinned: true }).then((all) => all.some((tab) => (tab.url || '').startsWith(${JSON.stringify(MARK)}) && tab.status === 'complete'))`;
const REMOVE_MARK = `chrome.tabs.query({}).then((all) => all.filter((tab) => (tab.url || tab.pendingUrl || '').startsWith(${JSON.stringify(MARK)})).map((tab) => chrome.tabs.remove(tab.id)))`;

export interface Sample {
  at: number;
  readable: boolean;
  browser: boolean;
  booted: boolean;
  state: string;
}

/**
 * Creates the pinned mark tab, waits until it loaded and gives the session service time to write it.
 *
 * @param driver The driver of the current window.
 */
export async function pinMarkTab(driver: Driver): Promise<void> {
  await driver.evaluate(`(async () => {
    const tab = await chrome.tabs.create({ url: ${JSON.stringify(MARK)}, active: false });
    await chrome.tabs.update(tab.id, { pinned: true });
    return tab.id;
  })()`);
  await driver.waitFor(MARK_LOADED, LOAD_WAIT_MS).catch(() => Promise.reject(new Error('the pinned mark tab did not load')));
  await sleep(FLUSH_MS);
}

/**
 * Notes every tab of the profile, then removes the mark tabs; errors are noted, not thrown.
 *
 * @param driver The driver of the current window.
 * @param label The variant label.
 */
export async function noteTabsAndClean(driver: Driver, label: string): Promise<void> {
  const tabs = await driver.evaluate<string>(TAB_STATE).catch((error: unknown) => `unreadable: ${String(error)}`);
  driver.note(`${label}: tabs ${tabs}`);
  await driver.evaluate(REMOVE_MARK).catch(() => undefined);
}

export class WindowSampler {
  #driver: Driver;
  #label: string;
  #lines: string[] = [];
  #run: { first: number; last: number; count: number; state: string } | null = null;
  public readonly samples: Sample[] = [];
  public readonly zero = Date.now();

  /**
   * Samples window.html every 2 s and writes the changes into the report notes.
   *
   * @param driver The driver of the window.
   * @param label The variant label that prefixes every note.
   */
  constructor(driver: Driver, label: string) {
    this.#driver = driver;
    this.#label = label;
  }

  /**
   * Adds an event line at the current time.
   *
   * @param text What happened.
   */
  public event(text: string): void {
    this.#close();
    this.#lines.push(`${this.#offset(Date.now())} event: ${text}`);
  }

  /**
   * Samples for a time, stopping early when a sample satisfies the condition and `extra` more were taken.
   *
   * @param ms How long to sample.
   * @param done Stops the sampling when true.
   * @param extra Samples taken after `done` first holds.
   */
  public async sampleFor(ms: number, done: (sample: Sample) => boolean = () => false, extra = 0): Promise<void> {
    const deadline = Date.now() + ms;
    let after = -1;
    while (Date.now() < deadline) {
      const sample = await this.#sample();
      if (after < 0 && done(sample)) {
        after = 0;
      } else if (after >= 0) {
        after++;
      }
      if (after >= extra) {
        return;
      }
      await sleep(SAMPLE_MS);
    }
  }

  /**
   * Writes the collected lines as one report note.
   */
  public flush(): void {
    this.#close();
    this.#driver.note(`${this.#label}: timeline (every ${SAMPLE_MS / MS_PER_SECOND} s, identical samples merged)\n${this.#lines.join('\n')}`);
  }

  async #sample(): Promise<Sample> {
    const at = Date.now();
    const timeout = sleep(PROBE_TIMEOUT_MS).then(() => 'timeout: no answer in 5 s');
    const state = await Promise.race([this.#driver.evaluate<string>(PROBE).catch((error: unknown) => `unreadable: ${error instanceof Error ? error.message : String(error)}`), timeout]);
    const parsed = parse(state);
    const sample: Sample = { at, readable: parsed !== null, browser: parsed?.browser === true, booted: parsed?.booted === true, state };
    this.samples.push(sample);
    this.#add(at, state);
    return sample;
  }

  #add(at: number, state: string): void {
    if (this.#run?.state === state) {
      this.#run.last = at;
      this.#run.count++;
      return;
    }
    this.#close();
    this.#run = { first: at, last: at, count: 1, state };
  }

  #close(): void {
    const run = this.#run;
    if (run !== null) {
      const span = run.count === 1 ? this.#offset(run.first) : `${this.#offset(run.first)}..${this.#offset(run.last).slice(2)} x${run.count}`;
      this.#lines.push(`${span} ${run.state}`);
    }
    this.#run = null;
  }

  #offset(at: number): string {
    return `t+${((at - this.zero) / MS_PER_SECOND).toFixed(1)}s`;
  }
}

function parse(state: string): { browser?: unknown; booted?: unknown } | null {
  try {
    return JSON.parse(state) as { browser?: unknown; booted?: unknown };
  } catch {
    return null;
  }
}

/**
 * @param sample A sample.
 * @returns Whether the window has its interface and the payload booted.
 */
export function bootedWindow(sample: Sample): boolean {
  return sample.browser && sample.booted;
}

/**
 * Describes where #browser was missing, or null when every readable sample after its first presence had it.
 *
 * @param samples The samples.
 * @param zero The time the offsets count from.
 * @returns The problem, or null.
 */
export function interfaceGap(samples: readonly Sample[], zero: number): string | null {
  const firstPresent = samples.findIndex((sample) => sample.browser);
  if (firstPresent < 0) {
    return `#browser was never present in ${samples.length} samples`;
  }
  const missing = samples.slice(firstPresent).filter((sample) => !sample.browser);
  if (missing.length === 0) {
    return null;
  }
  const first = missing[0] as Sample;
  return `#browser missing in ${missing.length} of ${samples.length - firstPresent} samples after it appeared, first at t+${((first.at - zero) / MS_PER_SECOND).toFixed(1)}s`;
}
