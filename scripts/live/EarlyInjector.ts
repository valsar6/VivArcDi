import type { CdpConnection, CdpParams } from './cdp/CdpConnection.js';
import { PayloadInjector } from './PayloadInjector.js';
import type { Report } from './Report.js';

export type BrowserConnector = (endpoint: string) => Promise<CdpConnection>;

/**
 * How long the lab waits for auto-attach to show a window that is still loading.
 */
export const EARLY_WAIT_MS = 5000;

const WINDOW_SUFFIX = '/window.html';
const WINDOW_TYPES = ['page', 'app'];

interface Attached {
  sessionId: string;
  targetInfo: { type: string; url: string };
  waitingForDebugger: boolean;
}

function isWindow(info: Attached['targetInfo']): boolean {
  return WINDOW_TYPES.includes(info.type) && info.url.endsWith(WINDOW_SUFFIX);
}

export class EarlyInjector {
  #browser: CdpConnection | null = null;
  #bootstrap: string;
  #seen = false;
  #problem = '';
  #registered = false;
  #found: () => void = () => undefined;

  private constructor(bootstrap: string) {
    this.#bootstrap = bootstrap;
  }

  /**
   * Registers the payload in a restarted window before window.html loads: auto-attach pauses new targets,
   * the bootstrap is registered on the window's session and the window is resumed, with no reload.
   *
   * @param connect Opens the browser-level connection; a fake in tests.
   * @param endpoint Base URL of the debugging endpoint.
   * @param bootstrap The script to register before the page scripts.
   * @param waitMs How long to wait for the window to show up paused.
   * @returns The injector; `registered` tells whether the window got the payload.
   */
  public static async arm(connect: BrowserConnector, endpoint: string, bootstrap: string, waitMs = EARLY_WAIT_MS): Promise<EarlyInjector> {
    const early = new EarlyInjector(bootstrap);
    try {
      await early.#listen(await connect(endpoint), waitMs);
    } catch (error) {
      early.#problem = `auto-attach failed: ${error instanceof Error ? error.message : String(error)}`;
    }
    return early;
  }

  /**
   * @returns True when the payload was registered before window.html loaded.
   */
  public get registered(): boolean {
    return this.#registered;
  }

  /**
   * @returns The path taken and whether the window.html target was seen waiting for the debugger.
   */
  public get description(): string {
    const path = this.#registered ? 'registered before window.html loaded, without a reload' : 'the window existed before auto-attach, injected with a reload';
    return `auto-attach path: ${path}; window.html target seen waiting for the debugger: ${this.#seen ? 'yes' : 'no'}${this.#problem === '' ? '' : `; ${this.#problem}`}`;
  }

  /**
   * Closes the browser connection, which ends the session that holds the registration.
   */
  public close(): void {
    this.#browser?.close();
  }

  async #listen(browser: CdpConnection, waitMs: number): Promise<void> {
    this.#browser = browser;
    browser.on('Target.attachedToTarget', (params): void => void this.#attached(browser, params as unknown as Attached));
    await browser.send('Target.setDiscoverTargets', { discover: true });
    await browser.send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: true });
    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, waitMs);
      this.#found = (): void => {
        clearTimeout(timer);
        resolve();
      };
    });
    await browser.send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: true });
  }

  async #attached(browser: CdpConnection, { sessionId, targetInfo, waitingForDebugger }: Attached): Promise<void> {
    const resume = (): Promise<CdpParams> => browser.send('Runtime.runIfWaitingForDebugger', {}, sessionId);
    if (!waitingForDebugger) {
      return;
    }
    if (!isWindow(targetInfo)) {
      await resume().catch(() => undefined);
      return;
    }
    this.#seen = true;
    try {
      await browser.send('Page.enable', {}, sessionId);
      await browser.send('Page.setBypassCSP', { enabled: true }, sessionId);
      await browser.send('Page.addScriptToEvaluateOnNewDocument', { source: this.#bootstrap }, sessionId);
      this.#registered = true;
    } catch (error) {
      this.#problem = `registering on the window session failed: ${error instanceof Error ? error.message : String(error)}`;
    }
    await resume().catch(() => undefined);
    this.#found();
  }
}

/**
 * Arms the early registration of a restart when the lab has a browser connector.
 *
 * @param parts The connector, the served payload and the wait.
 * @param endpoint Base URL of the debugging endpoint.
 * @returns The injector, or null when the lab has no browser connector.
 */
export async function armEarly(parts: { browser?: BrowserConnector | undefined; payloadUrl: string; earlyWaitMs?: number | undefined }, endpoint: string): Promise<EarlyInjector | null> {
  const { browser, payloadUrl, earlyWaitMs } = parts;
  return browser === undefined ? null : EarlyInjector.arm(browser, endpoint, PayloadInjector.bootstrap(payloadUrl), earlyWaitMs);
}

/**
 * Adds the note that says which path the payload took on a restart.
 *
 * @param early What the early registration did, null when it was not tried.
 * @param report Where the note goes.
 * @param number The restart number.
 */
export function noteEarly(early: EarlyInjector | null, report: Report, number: number): void {
  if (early !== null) {
    const text = early.registered ? 'the payload was registered before window.html loaded, without a reload' : 'the window existed before auto-attach, the payload was injected with a reload';
    report.addNote(`restart ${number}: ${text}`);
  }
}
