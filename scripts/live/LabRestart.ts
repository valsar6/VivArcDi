import type { CdpConnection } from './cdp/CdpConnection.js';
import { pageTabs } from './cdp/PageTabs.js';
import { waitForActiveLine } from './checks/BootCheck.js';
import { ConsoleLog } from './ConsoleLog.js';
import { Driver } from './Driver.js';
import { LAB_WINDOW_SIZE } from './LabWindow.js';
import type { LabWindowControl } from './LabWindow.js';
import { PrivateWindows } from './PrivateWindows.js';
import type { PrivateWindow, WindowKind } from './PrivateWindows.js';
import type { LabProcess, Opened, RestartParts, RunningVivaldi } from './RestartParts.js';
import { PayloadInjector } from './PayloadInjector.js';
import { PROFILE_WAIT_MS, waitForFreeProfile } from './ProfileWait.js';
import { explainExit, RestartError } from './RestartError.js';
import type { RestartStage } from './RestartError.js';
import { waitForInterface } from './RestoredInterface.js';
import type { Session } from './Session.js';

export { PROFILE_POLL_MS, PROFILE_WAIT_MS } from './ProfileWait.js';
export type { ProfileWatch } from './ProfileWait.js';
export { explainExit, RestartError } from './RestartError.js';
export type { RestartStage } from './RestartError.js';
export type { PrivateWindow } from './PrivateWindows.js';
export type { LabProcess, Opened, RestartParts, RunningVivaldi } from './RestartParts.js';

export interface LabControl {
  restart(): Promise<Driver>;
  privateWindow(): Promise<PrivateWindow>;
  secondWindow(): Promise<PrivateWindow>;
}

type StageRunner = <T>(stage: RestartStage, work: () => Promise<T>) => Promise<T>;

/**
 * The stages of the first launch whose errors name their stage (spec 114 FR-4).
 */
const NAMED_FIRST_STAGES: readonly RestartStage[] = ['interface', 'inject'];

/**
 * How long the lab waits for Vivaldi to end after `Browser.close` before it uses the signal stop.
 */
export const QUIT_GRACE_MS = 15_000;

const MS_PER_SECOND = 1000;

export class LabRestart {
  #parts: RestartParts;
  #processes: LabProcess[] = [];
  #vivaldi: RunningVivaldi | null = null;
  #cdp: CdpConnection | null = null;
  #window: LabWindowControl | null = null;
  #selectors: Record<string, string> = {};
  #restarts = 0;

  /**
   * Starts the lab Vivaldi and restarts it on the same profile; both go through one attach path.
   *
   * @param parts The executable, the profile and the steps of a launch.
   */
  constructor(parts: RestartParts) {
    this.#parts = parts;
  }

  /**
   * @returns Every Vivaldi process of the run, the first launch first.
   */
  public get processes(): readonly LabProcess[] {
    return this.#processes;
  }

  /**
   * @returns The connection to the window of the running Vivaldi, null before the first launch.
   */
  public get cdp(): CdpConnection | null {
    return this.#cdp;
  }

  /**
   * @returns The window control of the running Vivaldi, null before the first launch.
   */
  public get window(): LabWindowControl | null {
    return this.#window;
  }

  /**
   * Launches the first Vivaldi, starts the payload and pins the window; the errors of `interface` and `inject`
   * name their stage, the others are not wrapped.
   *
   * @param catalog Loads the selectors before the lab waits for the interface.
   * @returns The driver and the console of the new window.
   */
  public async first(catalog: () => Promise<Record<string, string>>): Promise<Opened> {
    const stage: StageRunner = async (name, work) => {
      try {
        return await work();
      } catch (error) {
        if (!NAMED_FIRST_STAGES.includes(name)) {
          throw error;
        }
        throw new Error(`first launch failed at ${name}: ${error instanceof Error ? error.message : String(error)}`, { cause: error });
      }
    };
    return this.#bring(stage, catalog);
  }

  /**
   * Quits the running Vivaldi, launches it again on the same profile and swaps the driver and the console of the session.
   *
   * @param session The session of the run.
   * @returns The driver of the new window.
   * @throws {RestartError} When a stage fails.
   */
  public async restart(session: Session): Promise<Driver> {
    const platform = this.#parts.platform ?? process.platform;
    const number = ++this.#restarts;
    const stage: StageRunner = async (name, work) => {
      try {
        return await work();
      } catch (error) {
        throw new RestartError(name, error, platform);
      }
    };
    await stage('quit', () => this.#quit(number));
    const opened = await this.#bring(stage, () => Promise.resolve(this.#selectors));
    session.driver = opened.driver;
    session.console = opened.console;
    this.#parts.report.addNote(`restart ${number}: Vivaldi relaunched on the same profile`);
    return opened.driver;
  }

  /**
   * Opens a private window in the running Vivaldi, starts the payload in it as in the normal window and
   * returns a driver on it (spec 116 AC-19).
   *
   * @returns The driver of the private window and the way to close it.
   * @throws {Error} Starting `private window: <stage>:` when a stage fails.
   */
  public privateWindow(): Promise<PrivateWindow> {
    return this.#openWindow('private');
  }

  /**
   * Opens a second normal window as `privateWindow` opens a private one (spec 124 AC-8).
   *
   * @returns The driver of the second window and the way to close it.
   * @throws {Error} Starting `second window: <stage>:` when a stage fails.
   */
  public secondWindow(): Promise<PrivateWindow> {
    return this.#openWindow('second');
  }

  #openWindow(kind: WindowKind): Promise<PrivateWindow> {
    const parts = {
      endpoint: (this.#vivaldi as RunningVivaldi).endpoint,
      selectors: this.#selectors,
      normal: (): CdpConnection => this.#cdp as CdpConnection,
      settings: this.#parts,
    };
    return new PrivateWindows(parts, kind).open();
  }

  async #quit(number: number): Promise<void> {
    const { report, quitGraceMs = QUIT_GRACE_MS } = this.#parts;
    const vivaldi = this.#vivaldi as RunningVivaldi;
    const cdp = this.#cdp as CdpConnection;
    const ended = await vivaldi.quit(() => cdp.send('Browser.close'), quitGraceMs);
    if (!ended) {
      const stopped = await vivaldi.stop();
      report.addNote(`restart ${number}: quit did not end within ${quitGraceMs / MS_PER_SECOND} s, used the signal stop on ${stopped} processes`);
    }
    (this.#processes.at(-1) as LabProcess).exitedAt = this.#now();
    cdp.close();
    const { profileProcesses, profileWaitMs = PROFILE_WAIT_MS } = this.#parts;
    if (profileProcesses !== undefined) {
      await waitForFreeProfile(profileProcesses, profileWaitMs);
    }
  }

  async #bring(stage: StageRunner, catalog: () => Promise<Record<string, string>>): Promise<Opened> {
    const parts = this.#parts;
    const first = this.#vivaldi === null;
    const record: LabProcess = { pid: undefined, startedAt: this.#now(), exitedAt: null };
    this.#processes.push(record);
    const vivaldi = await stage('launch', () => parts.launch(parts.executable, parts.profile));
    record.pid = vivaldi.pid;
    this.#vivaldi = vivaldi;
    if (first) {
      parts.cleanup.add(async () => void (await this.#vivaldi?.stop()));
      parts.cleanup.add(() => this.#cdp?.close());
    }
    const opened = await stage('attach', () => this.#attach(vivaldi, record));
    const cdp = this.#cdp as CdpConnection;
    if (first) {
      this.#selectors = await catalog();
    }
    await this.#startPayload(stage, cdp);
    const driver = new Driver(cdp, this.#selectors, pageTabs(vivaldi.endpoint), (text) => parts.report.addNote(text));
    const window = parts.labWindow(driver);
    this.#window = window;
    if (!first) {
      await stage('active', () => this.#active(opened.console));
    }
    await stage('pin', () => this.#pin(driver, window, first));
    return { driver, console: opened.console };
  }

  async #startPayload(stage: StageRunner, cdp: CdpConnection): Promise<void> {
    await stage('interface', () => waitForInterface(cdp, this.#browserSelector(), this.#parts.interfaceWaitMs));
    await stage('inject', () => new PayloadInjector(cdp).start());
  }

  #browserSelector(): string {
    const css = this.#selectors['browser'];
    if (css === undefined) {
      throw new Error('the selector catalog has no browser selector');
    }
    return css;
  }

  async #attach(vivaldi: RunningVivaldi, record: LabProcess): Promise<{ console: ConsoleLog }> {
    const cdp = await this.#parts.attach(vivaldi.endpoint);
    this.#cdp = cdp;
    vivaldi.onExit((code, signal) => {
      record.exitedAt = this.#now();
      cdp.die(explainExit(code, signal));
    });
    const console = new ConsoleLog(cdp);
    await cdp.send('Runtime.enable');
    await cdp.send('Page.bringToFront').catch(() => undefined);
    return { console };
  }

  async #active(console: ConsoleLog): Promise<void> {
    if ((await waitForActiveLine(console, this.#parts.activeWaitMs)) === null) {
      throw new Error('the active line did not appear in the new window');
    }
  }

  async #pin(driver: Driver, window: LabWindowControl, first: boolean): Promise<void> {
    if (!(await window.pin())) {
      const inner = await window.inner();
      throw new Error(`the lab window is too small: expected at least ${LAB_WINDOW_SIZE.width}x${LAB_WINDOW_SIZE.height}, got ${inner.width}x${inner.height}`);
    }
    if (first) {
      this.#parts.report.addNote(`Window at the start of the run: ${await window.describe()}`);
    }
    await this.#parts.pinExtensions(driver);
  }

  #now(): number {
    return (this.#parts.now ?? Date.now)();
  }
}
