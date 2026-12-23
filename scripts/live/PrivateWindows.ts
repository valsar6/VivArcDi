import { CdpConnection } from './cdp/CdpConnection.js';
import { pageTabs } from './cdp/PageTabs.js';
import { listTargets, WindowTarget } from './cdp/WindowTarget.js';
import type { TargetLister } from './cdp/WindowTarget.js';
import type { Cleanup } from './Cleanup.js';
import { Driver } from './Driver.js';
import { PayloadInjector } from './PayloadInjector.js';
import type { Report } from './Report.js';
import { waitForInterface } from './RestoredInterface.js';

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
  /** The connection to the normal window, read when the private window opens and when it closes. */
  normal(): CdpConnection;
  settings: PrivateWindowSettings;
}

type Stage = 'open' | 'target' | 'interface' | 'inject';

const CREATE = 'chrome.windows.create({ incognito: true, focused: true }).then((created) => created.id)';

export class PrivateWindows {
  #parts: PrivateWindowParts;
  #seen: string[] = [];

  /**
   * Opens a private window of the lab Vivaldi and starts the payload in it (spec 116 AC-19).
   *
   * @param parts The endpoint, the selectors and the steps that tests replace.
   */
  constructor(parts: PrivateWindowParts) {
    this.#parts = parts;
  }

  /**
   * Opens the window, waits for its own `window.html` target, starts the payload there and registers the closing
   * with the cleanup of the run.
   *
   * @returns The driver of the private window and the way to close it.
   * @throws {Error} Starting `private window: <stage>:` when a stage fails; the window is then closed again.
   */
  public async open(): Promise<PrivateWindow> {
    const { endpoint, settings } = this.#parts;
    const list = settings.listTargets ?? listTargets;
    const known = WindowTarget.urls(await list(endpoint));
    const id = await this.#stage('open', () => this.#normal().evaluate<number>(CREATE));
    const held: { connection: CdpConnection | null } = { connection: null };
    const close = this.#closing(id, held);
    try {
      const connection = await this.#stage('target', () => this.#connect(known));
      held.connection = connection;
      await this.#stage('interface', () => waitForInterface(connection, this.#browser(), settings.interfaceWaitMs));
      await this.#stage('inject', () => new PayloadInjector(connection).start());
      settings.cleanup.add(close);
      return { driver: new Driver(connection, this.#parts.selectors, pageTabs(endpoint, list), (text) => settings.report.addNote(text)), close };
    } catch (error) {
      await close().catch(() => undefined);
      throw error;
    }
  }

  #normal(): Driver {
    return new Driver(this.#parts.normal(), this.#parts.selectors);
  }

  #closing(id: number, held: { connection: CdpConnection | null }): () => Promise<void> {
    let closed = false;
    return async (): Promise<void> => {
      if (closed) {
        return;
      }
      closed = true;
      try {
        await this.#normal().evaluate(`chrome.windows.remove(${id})`);
      } finally {
        held.connection?.close();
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
      throw new Error(`private window: ${stage}: ${error instanceof Error ? error.message : String(error)}`, { cause: error });
    }
  }
}
