import type { CdpConnection, CdpParams } from './cdp/CdpConnection.js';
import { shorten } from './WindowProbe.js';

const MS_PER_SECOND = 1000;
const EVENT_LINES = 12;
const LINE_WIDTH = 400;
const ERROR_STATUS = 400;
const PAYLOAD_NAME = /[^/]*$/;
const LOADER = 'loader.js';

/**
 * Words a time since a start.
 *
 * @param now The time now.
 * @param start The start.
 * @returns For example `t+1.5s`.
 */
export function since(now: number, start: number): string {
  return `t+${((now - start) / MS_PER_SECOND).toFixed(1)}s`;
}

export class RestartTrace {
  #now: () => number;
  #start: number;
  #payloadUrl: string;
  #created = 0;
  #destroyed = 0;
  #navigation: string[] = [];
  #requests = new Map<string, string>();
  #failures: string[] = [];
  #seen = 0;
  #failed = 0;

  /**
   * Keeps the navigation, the execution contexts and the requests of the payload that one connection sees.
   *
   * @param cdp The connection to the new window; register before `Runtime.enable`.
   * @param payloadUrl Base URL of the served payload.
   * @param now Tells the time.
   */
  constructor(cdp: CdpConnection, payloadUrl: string, now: () => number) {
    this.#now = now;
    this.#start = now();
    this.#payloadUrl = payloadUrl;
    cdp.on('Runtime.executionContextCreated', () => void this.#created++);
    cdp.on('Runtime.executionContextDestroyed', () => void this.#destroyed++);
    cdp.on('Page.frameNavigated', (params) => this.#navigated(params));
    cdp.on('Page.lifecycleEvent', (params) => this.#lifecycle(params));
    cdp.on('Network.requestWillBeSent', (params) => this.#requested(params));
    cdp.on('Network.loadingFailed', (params) => this.#loadingFailed(params));
    cdp.on('Network.responseReceived', (params) => this.#responded(params));
  }

  /**
   * @returns The time the trace started at, for the other readers of the same wait.
   */
  public get start(): number {
    return this.#start;
  }

  /**
   * @returns Lines on the execution contexts, the navigation and the requests of the payload.
   */
  public describe(): string[] {
    return [
      `execution contexts: ${this.#created} created, ${this.#destroyed} destroyed`,
      `navigation (${this.#navigation.length} events):`,
      ...this.#navigation.slice(0, EVENT_LINES),
      `payload requests: ${this.#seen} seen, ${this.#failed} failed`,
      ...this.#failures.slice(0, EVENT_LINES),
    ];
  }

  #stamp(): string {
    return since(this.#now(), this.#start);
  }

  #navigated(params: CdpParams): void {
    const frame = (params['frame'] ?? {}) as { url?: string; parentId?: string };
    const kind = frame.parentId === undefined ? 'frameNavigated' : 'subframeNavigated';
    this.#navigation.push(shorten(`${this.#stamp()} ${kind} ${frame.url ?? ''}`, LINE_WIDTH));
  }

  #lifecycle(params: CdpParams): void {
    const name = String(params['name']);
    if (name === 'load' || name === 'DOMContentLoaded') {
      this.#navigation.push(`${this.#stamp()} lifecycle ${name}`);
    }
  }

  #requested(params: CdpParams): void {
    const url = String(((params['request'] ?? {}) as { url?: string }).url ?? '');
    if (url.startsWith(this.#payloadUrl)) {
      this.#seen++;
      this.#requests.set(String(params['requestId']), PAYLOAD_NAME.exec(url)?.[0] ?? url);
    }
  }

  #responded(params: CdpParams): void {
    const name = this.#requests.get(String(params['requestId']));
    const status = Number(((params['response'] ?? {}) as { status?: number }).status ?? 0);
    if (name !== undefined && (name === LOADER || status >= ERROR_STATUS)) {
      this.#failures.push(`${this.#stamp()} ${name} status ${status}`);
    }
  }

  #loadingFailed(params: CdpParams): void {
    const name = this.#requests.get(String(params['requestId']));
    if (name !== undefined) {
      this.#failed++;
      const reason = params['blockedReason'];
      const blocked = typeof reason === 'string' ? ` blocked=${reason}` : '';
      this.#failures.push(`${this.#stamp()} ${name} failed ${String(params['errorText'])}${blocked}`);
    }
  }
}
