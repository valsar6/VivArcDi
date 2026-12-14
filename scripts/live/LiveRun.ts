import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import type { CdpConnection } from './cdp/CdpConnection.js';
import { pageTabs } from './cdp/PageTabs.js';
import { waitForActiveLine } from './checks/BootCheck.js';
import type { CatalogFile } from './checks/SelectorCheck.js';
import { Cleanup } from './Cleanup.js';
import { ConsoleLog } from './ConsoleLog.js';
import { CrashReports, type CrashWait } from './CrashReports.js';
import { Driver } from './Driver.js';
import { isNoElementFailure, LAB_WINDOW_SIZE, type LabWindowControl } from './LabWindow.js';
import type { LabBuild } from './LabVivaldi.js';
import { PayloadInjector } from './PayloadInjector.js';
import type { CheckResult, Report, RunFacts } from './Report.js';
import type { Check, Session } from './Session.js';
import type { ExitListener } from './VivaldiProcess.js';

export interface LabProfile {
  path: string;
  remove(): Promise<void>;
}

export interface RunningVivaldi {
  endpoint: string;
  readonly pid?: number | undefined;
  onExit(listener: ExitListener): void;
  stop(): Promise<void>;
}

export interface ServedPayload {
  url: string;
  close(): Promise<void>;
}

export interface LiveRunParts {
  prepareLab(): Promise<LabBuild>;
  deployPayload(build: LabBuild): Promise<void>;
  servePayload(vivaldiVersion: string): Promise<ServedPayload>;
  createProfile(): Promise<LabProfile>;
  launch(executable: string, profile: string): Promise<RunningVivaldi>;
  attach(endpoint: string): Promise<CdpConnection>;
  catalog(vivaldiVersion: string): Promise<CatalogFile>;
  labWindow(driver: Driver): LabWindowControl;
  pinExtensions(driver: Driver): Promise<void>;
  checks(catalog: CatalogFile): Check[];
  report: Report;
  payloadVersion: string;
  browserLog: string;
  crashWait?: Omit<CrashWait, 'since'>;
}

/**
 * Name of the result reported when the run stops before or between the checks.
 */
export const RUN_FAILURE = 'live run';

const WINDOW_GRACE_MS = 5000;
const SYSTEM_REPORTS = '/Library/Logs/DiagnosticReports';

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

export class LiveRun {
  #parts: LiveRunParts;
  #cleanup: Cleanup;
  #facts: RunFacts;
  #exitedAt: number | null = null;
  #browserPid: number | undefined;
  #cdp: CdpConnection | null = null;
  #window: LabWindowControl | null = null;

  /**
   * One live verification run: prepare the lab, start Vivaldi, run the checks, report, clean up.
   *
   * @param parts The steps of a run; fakes in tests.
   * @param cleanup Undo steps, also run when the process is interrupted.
   */
  constructor(parts: LiveRunParts, cleanup: Cleanup = new Cleanup()) {
    this.#parts = parts;
    this.#cleanup = cleanup;
    this.#facts = {
      vivaldiVersion: 'unknown',
      payloadVersion: parts.payloadVersion,
      catalogVersion: null,
      browserLog: parts.browserLog,
      crashReports: [],
    };
  }

  /**
   * Runs every check and writes the report; Vivaldi and the profile are gone when it returns.
   *
   * @returns The exit code: 0 when every check passed or was not checked, 1 otherwise.
   */
  public async run(): Promise<number> {
    const { report } = this.#parts;
    let console: ConsoleLog | null = null;
    try {
      const opened = await this.#open();
      console = opened.session.console;
      await waitForActiveLine(console);
      for (const check of this.#parts.checks(opened.catalog)) {
        await this.#runCheck(check, opened.session);
      }
      if (report.failed) {
        await report.saveDom(await opened.session.driver.evaluate<string>('document.documentElement.outerHTML'));
      }
    } catch (error) {
      report.add([{ name: RUN_FAILURE, outcome: 'fail', detail: error instanceof Error ? error.message : String(error) }]);
    } finally {
      report.setConsole(console?.lines ?? []);
      await this.#cleanup.run();
      await report.write(this.#facts);
    }
    return report.failed ? 1 : 0;
  }

  /**
   * Starts the lab Vivaldi, hands the session to an action, then cleans up.
   *
   * @param action What to do with the running Vivaldi, e.g. run a probe.
   * @returns What the action returned.
   */
  public async with<T>(action: (session: Session) => Promise<T>): Promise<T> {
    try {
      return await action((await this.#open()).session);
    } finally {
      await this.#cleanup.run();
    }
  }

  async #open(): Promise<{ session: Session; catalog: CatalogFile }> {
    const parts = this.#parts;
    const lab = await parts.prepareLab();
    this.#facts.vivaldiVersion = lab.vivaldiVersion;
    await parts.deployPayload(lab);
    const payload = await parts.servePayload(lab.vivaldiVersion);
    this.#cleanup.add(() => payload.close());
    const profile = await parts.createProfile();
    this.#cleanup.add(() => profile.remove());
    this.#collectCrashReports(lab.executable, profile.path, Date.now());
    const vivaldi = await parts.launch(lab.executable, profile.path);
    this.#browserPid = vivaldi.pid;
    this.#cleanup.add(() => vivaldi.stop());
    const cdp = await parts.attach(vivaldi.endpoint);
    this.#cdp = cdp;
    vivaldi.onExit((code, signal) => {
      this.#exitedAt = Date.now();
      cdp.die(explainExit(code, signal));
    });
    this.#cleanup.add(() => cdp.close());
    const console = new ConsoleLog(cdp);
    await cdp.send('Runtime.enable');
    await cdp.send('Page.bringToFront').catch(() => undefined);
    await new PayloadInjector(cdp).inject(payload.url);
    const catalog = await parts.catalog(lab.vivaldiVersion);
    this.#facts.catalogVersion = catalog.version;
    const driver = new Driver(cdp, catalog.selectors, pageTabs(vivaldi.endpoint), (text) => parts.report.addNote(text));
    const window = parts.labWindow(driver);
    this.#window = window;
    const pinned = await window.pin();
    if (!pinned) {
      const inner = await window.inner();
      throw new Error(`the lab window is too small: expected at least ${LAB_WINDOW_SIZE.width}x${LAB_WINDOW_SIZE.height}, got ${inner.width}x${inner.height}`);
    }
    const reading = await window.describe();
    parts.report.addNote(`Window at the start of the run: ${reading}`);
    await parts.pinExtensions(driver);
    return { session: { driver, console }, catalog };
  }

  #collectCrashReports(executable: string, profileDir: string, windowStart: number): void {
    this.#cleanup.add(async () => {
      const since = this.#exitedAt ?? this.#cdp?.diedAt ?? null;
      const options = {
        profileDir,
        platform: process.platform,
        homeDir: homedir(),
        systemReportsDir: SYSTEM_REPORTS,
        processName: basename(executable),
        windowStart,
        windowEnd: Date.now() + WINDOW_GRACE_MS,
        destination: join(this.#parts.report.directory, 'crashes'),
        pid: this.#browserPid,
      };
      const wait = since === null ? undefined : { ...this.#parts.crashWait, since };
      this.#facts.crashReports = await CrashReports.collect(options, wait);
    });
  }

  async #runCheck(check: Check, session: Session): Promise<void> {
    const started = Date.now();
    session.driver.failureShot.take();
    const results = await check.run(session);
    const durationMs = Date.now() - started;
    results.forEach((result) => (result.durationMs = durationMs));
    this.#parts.report.add(results);
    const failed = results.filter((result: CheckResult) => result.outcome === 'fail');
    if (failed.some((result) => isNoElementFailure(result.detail)) && this.#window !== null) {
      this.#parts.report.addNote(`Window when ${failed[0]?.name ?? 'a check'} found no element: ${await this.#window.describe()}`);
    }
    const first = failed[0];
    if (first === undefined) {
      return;
    }
    const png = session.driver.failureShot.take() ?? (await session.driver.screenshot().catch(() => null));
    if (png !== null) {
      await this.#parts.report.saveScreenshot(first.name, png, failed);
    }
  }
}
