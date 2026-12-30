import { CdpConnection } from './cdp/CdpConnection.js';
import { pageTabs } from './cdp/PageTabs.js';
import { listTargets, WindowTarget } from './cdp/WindowTarget.js';
import type { TargetLister } from './cdp/WindowTarget.js';
import type { Cleanup } from './Cleanup.js';
import { Driver } from './Driver.js';
import { PayloadInjector } from './PayloadInjector.js';
import type { Report } from './Report.js';
import { waitForInterface } from './RestoredInterface.js';

/** Another window of the lab Vivaldi with the payload in it. */
export interface PrivateWindow {
  driver: Driver;
  /**
   * Removes the window and closes its connection; a second call does nothing.
   */
  close(): Promise<void>;
}

export interface PrivateWindowSettings {
  cleanup: Cleanup;
  report: Pick<Report, 'addNote'>;
  listTargets?: TargetLister | undefined;
  connect?: ((url: string) => Promise<CdpConnection>) | undefined;
  targetWaitMs?: number | undefined;
  interfaceWaitMs?: number | undefined;
}

export interface PrivateWindowParts {
  endpoint: string;
  selectors: Record<string, string>;
  /** The connection to the normal window, which opens the private one. */
  normal(): CdpConnection;
  settings: PrivateWindowSettings;
}

/** A private window, or a second normal one. */
export type WindowKind = 'private' | 'second';

type Stage = 'open' | 'target' | 'interface' | 'inject';

const CREATE: Readonly<Record<WindowKind, string>> = {
  private: 'chrome.windows.create({ incognito: true, focused: true }).then(() => null)',
  second: 'chrome.windows.create({ focused: false }).then(() => null)',
};
const CLOSE_ITSELF = 'setTimeout(() => chrome.windows.getCurrent().then((current) => chrome.windows.remove(current.id))) > 0';

export class PrivateWindows {
  #parts: PrivateWindowParts;
  #kind: WindowKind;
  #seen: string[] = [];

  /**
   * Opens another window of the lab Vivaldi and starts the payload in it: a private one (spec 116 AC-19) or a
   * second normal one (spec 124 AC-8).
   *
   * @param parts The endpoint, the selectors and the steps that tests replace.
   * @param kind The window to open.
   */
  constructor(parts: PrivateWindowParts, kind: WindowKind = 'private') {
    this.#parts = parts;
    this.#kind = kind;
  }

  /**
   * Opens the window, waits for its own `window.html` target, starts the payload there and registers the closing
   * with the cleanup of the run. Vivaldi hides a private window from the normal one, which gets null instead of
   * its id, so the private window closes itself; one that never showed a target closes with Vivaldi.
   *
   * @returns The driver of the private window and the way to close it.
   * @throws {Error} Starting `<kind> window: <stage>:` when a stage fails; a window already connected is then closed again.
   */
  public async open(): Promise<PrivateWindow> {
    const { endpoint, settings } = this.#parts;
    const list = settings.listTargets ?? listTargets;
    const known = WindowTarget.urls(await list(endpoint));
    await this.#stage('open', () => new Driver(this.#parts.normal(), this.#parts.selectors).evaluate(CREATE[this.#kind]));
    const connection = await this.#stage('target', () => this.#connect(known));
    const close = this.#closing(connection);
    try {
      await this.#stage('interface', () => waitForInterface(connection, this.#browser(), settings.interfaceWaitMs));
      await this.#stage('inject', () => new PayloadInjector(connection).start());
      settings.cleanup.add(close);
      return { driver: new Driver(connection, this.#parts.selectors, pageTabs(endpoint, list), (text) => settings.report.addNote(text)), close };
    } catch (error) {
      await close().catch(() => undefined);
      throw error;
    }
  }

  #closing(connection: CdpConnection): () => Promise<void> {
    let closed = false;
    return async (): Promise<void> => {
      if (closed) {
        return;
      }
      closed = true;
      try {
        await new Driver(connection, this.#parts.selectors).evaluate(CLOSE_ITSELF);
      } finally {
        connection.close();
      }
    };
  }

  async #connect(known: string[]): Promise<CdpConnection> {
    const { endpoint, settings } = this.#parts;
    const list = settings.listTargets ?? listTargets;
    const connect = settings.connect ?? ((url: string): Promise<CdpConnection> => CdpConnection.connect(url));
    const recording: TargetLister = async (at) => {
      const targets = await list(at);
      this.#seen = targets.map((target) => target.url);
      return targets;
    };
    try {
      return await connect(await WindowTarget.find(endpoint, recording, settings.targetWaitMs, known));
    } catch (error) {
      throw new Error(`${error instanceof Error ? error.message : String(error)}; the targets seen are ${JSON.stringify(this.#seen)}`, { cause: error });
    }
  }

  #browser(): string {
    const css = this.#parts.selectors['browser'];
    if (css === undefined) {
      throw new Error('the selector catalog has no browser selector');
    }
    return css;
  }

  async #stage<T>(stage: Stage, work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (error) {
      throw new Error(`${this.#kind} window: ${stage}: ${error instanceof Error ? error.message : String(error)}`, { cause: error });
    }
  }
}
