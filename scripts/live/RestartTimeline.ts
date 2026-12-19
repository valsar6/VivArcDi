import { setTimeout as sleep } from 'node:timers/promises';
import type { TargetInfo, TargetLister } from './cdp/WindowTarget.js';
import { since } from './RestartTrace.js';
import { EXTENSION_SCHEME, probeTarget, shorten, unreadable } from './WindowProbe.js';
import type { Connector } from './WindowProbe.js';

export interface TimelineParts {
  list: TargetLister;
  endpoint: string;
  connect: Connector;
  now: () => number;
  intervalMs?: number | undefined;
}

const SAMPLE_INTERVAL_MS = 2000;
const MS_PER_SECOND = 1000;
const LINE_WIDTH = 400;
const MARKER_WIDTH = 500;
const SAMPLE_LINES = 24;
const ID_WIDTH = 8;
const URL_WIDTH = 70;
const TITLE_WIDTH = 24;
const UI_TARGET = new RegExp(`^${EXTENSION_SCHEME}//[^/]+/(window|main)\\.html`);

export class RestartTimeline {
  #parts: TimelineParts;
  #samples: string[] = [];
  #markerLines: string[] = [];
  #lastMarkers = '';
  #stopper = new AbortController();
  #running: Promise<void> | null = null;
  #start = 0;

  /**
   * Samples the targets of the debugging endpoint while a restart waits for the active line.
   *
   * @param parts Lists the targets, opens a probe connection and tells the time.
   */
  constructor(parts: TimelineParts) {
    this.#parts = parts;
  }

  /**
   * Starts sampling every 2 seconds, the first sample at once.
   *
   * @param start The time the timestamps count from.
   */
  public begin(start: number): void {
    this.#start = start;
    this.#running ??= this.#loop();
  }

  /**
   * Stops sampling and waits for the sample in flight.
   */
  public async stop(): Promise<void> {
    this.#stopper.abort();
    await this.#running;
  }

  /**
   * @returns A header and one line per sample.
   */
  public describe(): string[] {
    return [`timeline (${this.#samples.length} samples, every ${(this.#parts.intervalMs ?? SAMPLE_INTERVAL_MS) / MS_PER_SECOND} s from attach):`, ...this.#samples.slice(0, SAMPLE_LINES)];
  }

  /**
   * @returns A header and the samples in which the markers of window.html changed, empty before the first change.
   */
  public describeMarkers(): string[] {
    return ['markers:', ...this.#markerLines.slice(0, SAMPLE_LINES)];
  }

  async #loop(): Promise<void> {
    while (!this.#stopper.signal.aborted) {
      this.#samples.push(await this.#sample());
      await sleep(this.#parts.intervalMs ?? SAMPLE_INTERVAL_MS, undefined, { signal: this.#stopper.signal }).catch(() => undefined);
    }
  }

  async #sample(): Promise<string> {
    const stamp = since(this.#parts.now(), this.#start);
    try {
      const targets = (await this.#parts.list(this.#parts.endpoint)).filter(({ type }) => type === 'app' || type === 'page');
      const ordered = [...targets.filter(({ url }) => UI_TARGET.test(url)), ...targets.filter(({ url }) => !UI_TARGET.test(url))];
      const seen: string[] = [];
      const words = await Promise.all(ordered.map((target) => this.#word(target, (text) => seen.push(text))));
      this.#noteMarkers(stamp, seen.join(' ; '));
      return shorten(`${stamp} ${words.join(' ; ')}`, LINE_WIDTH);
    } catch (error) {
      return `${stamp} ${unreadable(error)}`;
    }
  }

  #noteMarkers(stamp: string, text: string): void {
    if (text !== '' && text !== this.#lastMarkers) {
      this.#lastMarkers = text;
      this.#markerLines.push(`${stamp} ${text.slice(0, MARKER_WIDTH)}`);
    }
  }

  async #word(target: TargetInfo, markers: (text: string) => void): Promise<string> {
    const attached = target.attached ?? (target.webSocketDebuggerUrl === undefined ? 'busy' : 'free');
    const head = [(target.id ?? '').slice(0, ID_WIDTH), target.type, shorten(target.url, URL_WIDTH), (target.title ?? '').slice(0, TITLE_WIDTH), String(attached)].join('|');
    if (!UI_TARGET.test(target.url) || target.webSocketDebuggerUrl === undefined) {
      return head;
    }
    return `${head}=>${await probeTarget(target.webSocketDebuggerUrl, this.#parts.connect, markers)}`;
  }
}
