/* eslint-disable max-lines -- temporary probe branch, never merged */
import type { CdpConnection } from './cdp/CdpConnection.js';
import { pageTabs } from './cdp/PageTabs.js';
import { waitForActiveLine } from './checks/BootCheck.js';
import type { Cleanup } from './Cleanup.js';
import { ConsoleLog } from './ConsoleLog.js';
import { Driver } from './Driver.js';
import { LAB_WINDOW_SIZE } from './LabWindow.js';
import type { LabWindowControl } from './LabWindow.js';
import { PayloadInjector } from './PayloadInjector.js';
import { PROFILE_WAIT_MS, waitForFreeProfile } from './ProfileWait.js';
import type { ProfileWatch } from './ProfileWait.js';
import type { Report } from './Report.js';
import { waitForInterface } from './RestoredInterface.js';
import { windowsProbe } from './WindowsProbe.js';
import type { Session } from './Session.js';
import type { ExitListener } from './VivaldiProcess.js';

export { PROFILE_POLL_MS, PROFILE_WAIT_MS } from './ProfileWait.js';
export type { ProfileWatch } from './ProfileWait.js';

export type RestartStage = 'quit' | 'launch' | 'attach' | 'interface' | 'inject' | 'active' | 'pin';

export interface LabControl {
  restart(): Promise<Driver>;
}

export interface RunningVivaldi {
  endpoint: string;
  readonly pid?: number | undefined;
  onExit(listener: ExitListener): void;
  quit(close: () => Promise<unknown>, graceMs: number): Promise<boolean>;
  stop(): Promise<number>;
}

export interface LabProcess {
  pid: number | undefined;
  startedAt: number;
  exitedAt: number | null;
}

export interface RestartParts {
  executable: string;
  profile: string;
  payloadUrl: string;
  launch(executable: string, profile: string): Promise<RunningVivaldi>;
  attach(endpoint: string): Promise<CdpConnection>;
  labWindow(driver: Driver): LabWindowControl;
  pinExtensions(driver: Driver): Promise<void>;
  report: Report;
  cleanup: Cleanup;
  now?: (() => number) | undefined;
  platform?: NodeJS.Platform | undefined;
  quitGraceMs?: number | undefined;
  activeWaitMs?: number | undefined;
  interfaceWaitMs?: number | undefined;
  profileProcesses?: ProfileWatch | undefined;
  profileWaitMs?: number | undefined;
}

export interface Opened {
  driver: Driver;
  console: ConsoleLog;
}

type StageRunner = <T>(stage: RestartStage, work: () => Promise<T>) => Promise<T>;

/**
 * How long the lab waits for Vivaldi to end after `Browser.close` before it uses the signal stop.
 */
export const QUIT_GRACE_MS = 15_000;

const MS_PER_SECOND = 1000;

/**
 * Words the exit of the lab browser for the report.
 *
 * @param code The exit code, null when a signal ended the process.
 * @param signal The signal that ended it, if any.
 * @returns The reason handed to the connection.
 */
export function explainExit(code: number | null, signal: NodeJS.Signals | null): string {
  return `the lab browser exited (code ${code ?? 'null'}, signal ${signal ?? 'none'})`;
}

export class RestartError extends Error {
  public readonly stage: RestartStage;
  public readonly platform: NodeJS.Platform;

  /**
   * A restart that stopped at one of its stages.
   *
   * @param stage The stage that failed.
   * @param cause What failed.
   * @param platform The platform of the lab, for the reader of the report.
   */
  constructor(stage: RestartStage, cause: unknown, platform: NodeJS.Platform) {
    super(`restart failed at ${stage} on ${platform}: ${cause instanceof Error ? cause.message : String(cause)}`, { cause });
    this.name = 'RestartError';
    this.stage = stage;
    this.platform = platform;
  }
}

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
   * @param parts The executable, the profile, the served payload and the steps of a launch.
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
   * Launches the first Vivaldi, injects the payload and pins the window; its errors are not wrapped.
   *
   * @param catalog Loads the selectors once the payload is injected.
   * @returns The driver and the console of the new window.
   */
  public async first(catalog: () => Promise<Record<string, string>>): Promise<Opened> {
    const opened = await this.#bring((_stage, work) => work(), catalog);
    windowsProbe(this.#parts.executable, 'after the first launch', (text) => this.#parts.report.addNote(text));
    return opened;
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
    const probe = (when: string): void => windowsProbe(this.#parts.executable, `restart ${number} ${when}`, (text) => this.#parts.report.addNote(text));
    probe('before quit');
    await stage('quit', () => this.#quit(number));
    probe('after quit');
    let opened: Opened;
    try {
      opened = await this.#bring(stage, () => Promise.resolve(this.#selectors));
    } catch (error) {
      probe('after the failure');
      throw error;
    }
    session.driver = opened.driver;
    session.console = opened.console;
    this.#parts.report.addNote(`restart ${number}: Vivaldi relaunched on the same profile`);
    return opened.driver;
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
      this.#selectors = await stage('inject', async () => {
        await new PayloadInjector(cdp).inject(parts.payloadUrl);
        return catalog();
      });
    } else {
      await stage('interface', () => waitForInterface(cdp, this.#browserSelector(), parts.interfaceWaitMs));
      await stage('inject', () => new PayloadInjector(cdp).start());
    }
    const driver = new Driver(cdp, this.#selectors, pageTabs(vivaldi.endpoint), (text) => parts.report.addNote(text));
    const window = parts.labWindow(driver);
    this.#window = window;
    if (!first) {
      await stage('active', () => this.#active(opened.console));
    }
    await stage('pin', () => this.#pin(driver, window, first));
    return { driver, console: opened.console };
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
