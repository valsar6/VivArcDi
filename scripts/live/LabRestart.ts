/* eslint-disable max-lines -- diagnostic branch test/112-restart-variants, never merged */
import { CdpConnection } from './cdp/CdpConnection.js';
import { pageTabs } from './cdp/PageTabs.js';
import { listTargets } from './cdp/WindowTarget.js';
import type { TargetLister } from './cdp/WindowTarget.js';
import { describeNewWindow, describeTargets, probeBaseline } from './RestartDiagnostics.js';
import type { KnownState } from './RestartDiagnostics.js';
import { ACTIVE_RETRY_MS, RESTART_ACTIVE_WAIT_MS, waitForActive } from './ActiveWait.js';
import type { Cleanup } from './Cleanup.js';
import { ConsoleLog } from './ConsoleLog.js';
import { Driver } from './Driver.js';
import { RestartWatch } from './RestartWatch.js';
import type { Connector } from './WindowProbe.js';
import type { LabWindowControl } from './LabWindow.js';
import { pinWindow } from './PinWindow.js';
import { armEarly, noteEarly } from './EarlyInjector.js';
import type { BrowserConnector, EarlyInjector } from './EarlyInjector.js';
import { describeInjection, PayloadInjector } from './PayloadInjector.js';
import type { Report } from './Report.js';
import type { Session } from './Session.js';
import { explainExit, RestartError } from './RestartError.js';
import type { RestartStage } from './RestartError.js';
import type { LabProcess, Opened, RestartOptions, RunningVivaldi } from './RestartTypes.js';

export { explainExit, RestartError } from './RestartError.js';
export type { RestartStage } from './RestartError.js';
export type { LabControl, LabProcess, Opened, RestartOptions, RunningVivaldi } from './RestartTypes.js';

export interface RestartParts {
  executable: string;
  profile: string;
  payloadUrl: string;
  launch(executable: string, profile: string): Promise<RunningVivaldi>;
  attach(endpoint: string): Promise<CdpConnection>;
  targets?: TargetLister | undefined;
  connect?: Connector | undefined;
  browser?: BrowserConnector | undefined;
  earlyWaitMs?: number | undefined;
  labWindow(driver: Driver): LabWindowControl;
  pinExtensions(driver: Driver): Promise<void>;
  report: Report;
  cleanup: Cleanup;
  now?: (() => number) | undefined;
  platform?: NodeJS.Platform | undefined;
  quitGraceMs?: number | undefined;
  activeWaitMs?: number | undefined;
  activeRetryMs?: number | undefined;
}

type StageRunner = <T>(stage: RestartStage, work: () => Promise<T>) => Promise<T>;

/**
 * How long the lab waits for Vivaldi to end after `Browser.close` before it uses the signal stop.
 */
export const QUIT_GRACE_MS = 15_000;

const MS_PER_SECOND = 1000;
const UNOBSERVED: RestartStage[] = ['quit', 'launch', 'attach'];

export class LabRestart {
  #parts: RestartParts;
  #processes: LabProcess[] = [];
  #vivaldi: RunningVivaldi | null = null;
  #cdp: CdpConnection | null = null;
  #window: LabWindowControl | null = null;
  #selectors: Record<string, string> = {};
  #console: ConsoleLog | null = null;
  #attachedTargets = '';
  #injections: string[] = [];
  #baseline: [string, string] = ['not read', 'not read'];
  #watch: RestartWatch | null = null;
  #restarts = 0;
  #early: EarlyInjector | null = null;
  #registered = false;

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
    return this.#bring((_stage, work) => work(), catalog, 0);
  }

  /**
   * Quits the running Vivaldi, launches it again on the same profile and swaps the driver and the console of the session.
   *
   * @param session The session of the run.
   * @param options `inject: false` relaunches without the payload: no auto-attach, no watch, no reload, no active wait, no pin.
   * @returns The driver of the new window.
   * @throws {RestartError} When a stage fails.
   */
  public async restart(session: Session, options: RestartOptions = {}): Promise<Driver> {
    const platform = this.#parts.platform ?? process.platform;
    const number = ++this.#restarts;
    const stage: StageRunner = async (name, work) => {
      try {
        return await work();
      } catch (error) {
        throw new RestartError(name, error, platform, await this.#diagnose(name, session));
      }
    };
    this.#console = null;
    await stage('quit', () => this.#quit(number));
    const inject = options.inject !== false;
    const opened = await this.#bring(stage, () => Promise.resolve(this.#selectors), number, inject);
    session.driver = opened.driver;
    session.console = opened.console;
    this.#parts.report.addNote(`restart ${number}: Vivaldi relaunched on the same profile${inject ? '' : ', without the payload'}`);
    return opened.driver;
  }

  /**
   * Reloads window.html of the running Vivaldi; registers the bootstrap first when this window has none.
   *
   * @returns What the reload did, for the report.
   */
  public async reload(): Promise<string> {
    const cdp = this.#cdp as CdpConnection;
    if (!this.#registered) {
      await this.#inject(cdp);
      return `registered the bootstrap and reloaded: ${this.#injections.at(-1) ?? ''}`;
    }
    const reply = await cdp.send('Page.reload');
    return `reloaded with the bootstrap already registered: ${JSON.stringify(reply)}`;
  }

  async #diagnose(name: RestartStage, session: Session): Promise<string> {
    const console = this.#console;
    const cdp = this.#cdp;
    if (console === null || cdp === null || UNOBSERVED.includes(name)) {
      return '';
    }
    session.console = console;
    await this.#watch?.stop();
    const known: KnownState = { attached: this.#attachedTargets, targets: () => this.#describeTargets(), injections: this.#injections, baseline: this.#baseline[0], baselineMarkers: this.#baseline[1], watch: this.#watch?.describe() ?? [] };
    return describeNewWindow(cdp, console, known);
  }

  async #describeTargets(): Promise<string> {
    return describeTargets(this.#parts.targets ?? listTargets, (this.#vivaldi as RunningVivaldi).endpoint);
  }

  async #quit(number: number): Promise<void> {
    const { report, quitGraceMs = QUIT_GRACE_MS } = this.#parts;
    const vivaldi = this.#vivaldi as RunningVivaldi;
    const cdp = this.#cdp as CdpConnection;
    const ended = await vivaldi.quit(() => cdp.send('Browser.close'), quitGraceMs);
    if (!ended) {
      report.addNote(`restart ${number}: quit did not end within ${quitGraceMs / MS_PER_SECOND} s, used the signal stop`);
      await vivaldi.stop();
    }
    (this.#processes.at(-1) as LabProcess).exitedAt = this.#now();
    cdp.close();
    this.#early?.close();
  }

  async #bring(stage: StageRunner, catalog: () => Promise<Record<string, string>>, number: number, inject = true): Promise<Opened> {
    const parts = this.#parts;
    const first = this.#vivaldi === null;
    const record: LabProcess = { pid: undefined, startedAt: this.#now(), exitedAt: null };
    this.#processes.push(record);
    const vivaldi = await stage('launch', () => parts.launch(parts.executable, parts.profile));
    const early = first || !inject ? null : await armEarly(parts, vivaldi.endpoint);
    this.#early = early;
    record.pid = vivaldi.pid;
    this.#vivaldi = vivaldi;
    if (first) {
      parts.cleanup.add(() => this.#vivaldi?.stop());
      parts.cleanup.add(() => this.#cdp?.close());
      parts.cleanup.add(() => this.#early?.close());
    }
    const opened = await stage('attach', () => this.#attach(vivaldi, record, !first, inject));
    const cdp = this.#cdp as CdpConnection;
    this.#selectors = await stage('inject', async () => {
      this.#injections = early === null ? [] : [early.description];
      this.#registered = early?.registered === true;
      if (inject && !this.#registered) {
        await this.#inject(cdp);
      }
      noteEarly(early, parts.report, number);
      return catalog();
    });
    const driver = new Driver(cdp, this.#selectors, pageTabs(vivaldi.endpoint), (text) => parts.report.addNote(text));
    const window = (this.#window = parts.labWindow(driver));
    if (!inject) {
      return { driver, console: opened.console };
    }
    await stage('active', () => this.#active(opened.console, number));
    await this.#watch?.stop();
    this.#baseline = first ? await probeBaseline(cdp) : this.#baseline;
    await stage('pin', () => pinWindow({ driver, window, first, report: parts.report, pinExtensions: (target) => parts.pinExtensions(target) }));
    return { driver, console: opened.console };
  }

  async #attach(vivaldi: RunningVivaldi, record: LabProcess, everything: boolean, watch = true): Promise<{ console: ConsoleLog }> {
    const cdp = await this.#parts.attach(vivaldi.endpoint);
    this.#cdp = cdp;
    vivaldi.onExit((code, signal) => {
      record.exitedAt = this.#now();
      cdp.die(explainExit(code, signal));
    });
    const console = new ConsoleLog(cdp, everything);
    this.#console = console;
    this.#watch = null;
    if (everything) {
      this.#attachedTargets = await this.#describeTargets();
      this.#watch = watch ? this.#watchOf(cdp, vivaldi.endpoint) : null;
    }
    await cdp.send('Runtime.enable');
    await cdp.send('Page.bringToFront').catch(() => undefined);
    await this.#watch?.begin();
    return { console };
  }

  #watchOf(cdp: CdpConnection, endpoint: string): RestartWatch {
    const { payloadUrl, targets = listTargets, connect = (url: string): Promise<CdpConnection> => CdpConnection.connect(url) } = this.#parts;
    return new RestartWatch(cdp, { payloadUrl, endpoint, list: targets, connect, now: () => this.#now() });
  }

  async #inject(cdp: CdpConnection): Promise<void> {
    this.#injections.push(describeInjection(await new PayloadInjector(cdp).inject(this.#parts.payloadUrl)));
    this.#registered = true;
  }

  async #active(console: ConsoleLog, number: number): Promise<void> {
    const { activeWaitMs, activeRetryMs, report } = this.#parts;
    const prefix = number === 0 ? '' : `restart ${number}: `;
    await waitForActive({
      console,
      first: number === 0,
      waitMs: number === 0 ? activeWaitMs : (activeWaitMs ?? RESTART_ACTIVE_WAIT_MS),
      retryMs: activeRetryMs,
      failure: () => this.#cdp?.failure ?? null,
      reinject: async () => {
        await this.#inject(this.#cdp as CdpConnection);
        report.addNote(`${prefix}the payload was injected again after ${(activeRetryMs ?? ACTIVE_RETRY_MS) / MS_PER_SECOND} s`);
      },
    });
  }

  #now(): number {
    return (this.#parts.now ?? Date.now)();
  }
}
