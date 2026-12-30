import { join } from 'node:path';
import type { CdpConnection } from './cdp/CdpConnection.js';
import type { TargetLister } from './cdp/WindowTarget.js';
import { waitForActiveLine } from './checks/BootCheck.js';
import type { CatalogFile } from './checks/SelectorCheck.js';
import { Cleanup } from './Cleanup.js';
import type { CrashWait } from './CrashReports.js';
import { LabRestart } from './LabRestart.js';
import type { LabControl, PrivateWindow, ProfileWatch, RunningVivaldi } from './LabRestart.js';
import type { Driver } from './Driver.js';
import { collectProcessReports } from './ProcessCrashReports.js';
import { isNoElementFailure } from './LabWindow.js';
import type { LabWindowControl } from './LabWindow.js';
import type { LabBuild } from './LabVivaldi.js';
import type { CheckResult, Report, RunFacts } from './Report.js';
import type { Check, Session } from './Session.js';

export interface LabProfile {
  path: string;
  remove(): Promise<void>;
}

export { explainExit } from './LabRestart.js';
export type { RunningVivaldi } from './LabRestart.js';

export interface LiveRunParts {
  prepareLab(): Promise<LabBuild>;
  deployPayload(build: LabBuild): Promise<void>;
  createProfile(): Promise<LabProfile>;
  launch(executable: string, profile: string): Promise<RunningVivaldi>;
  attach(endpoint: string): Promise<CdpConnection>;
  connect?: (url: string) => Promise<CdpConnection>;
  listTargets?: TargetLister;
  targetWaitMs?: number;
  catalog(vivaldiVersion: string): Promise<CatalogFile>;
  labWindow(driver: Driver): LabWindowControl;
  pinExtensions(driver: Driver): Promise<void>;
  checks(catalog: CatalogFile): Check[];
  report: Report;
  payloadVersion: string;
  browserLog: string;
  crashWait?: Omit<CrashWait, 'since'>;
  now?: () => number;
  platform?: NodeJS.Platform;
  quitGraceMs?: number;
  interfaceWaitMs?: number;
  stagedUpdate?: (build: LabBuild) => Promise<string[]>;
  profileProcesses?: ((profile: string) => ProfileWatch) | undefined;
}

/**
 * Name of the result reported when the run stops before or between the checks.
 */
export const RUN_FAILURE = 'live run';

export class LiveRun {
  #parts: LiveRunParts;
  #cleanup: Cleanup;
  #facts: RunFacts;
  #lab: LabRestart | null = null;
  #build: LabBuild | null = null;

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
    let session: Session | null = null;
    try {
      const opened = await this.#open();
      session = opened.session;
      await waitForActiveLine(session.console);
      for (const check of this.#parts.checks(opened.catalog)) {
        await this.#runCheck(check, opened.session);
      }
      if (report.failed) {
        await report.saveDom(await opened.session.driver.evaluate<string>('document.documentElement.outerHTML'));
      }
    } catch (error) {
      report.add([{ name: RUN_FAILURE, outcome: 'fail', detail: error instanceof Error ? error.message : String(error) }]);
    } finally {
      report.setConsole(session?.console.lines ?? []);
      await this.#cleanup.run();
      await this.#checkStagedUpdate();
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
    this.#build = lab;
    lab.notes?.forEach((note) => parts.report.addNote(note));
    this.#facts.vivaldiVersion = lab.vivaldiVersion;
    await parts.deployPayload(lab);
    const profile = await parts.createProfile();
    this.#cleanup.add(() => profile.remove());
    const { profileProcesses, ...rest } = parts;
    const watch = profileProcesses === undefined ? {} : { profileProcesses: profileProcesses(profile.path) };
    const restarter = new LabRestart({ ...rest, ...watch, executable: lab.executable, profile: profile.path, cleanup: this.#cleanup });
    this.#lab = restarter;
    this.#collectCrashReports(lab.executable, profile.path, restarter);
    const loaded: { catalog?: CatalogFile } = {};
    const { driver, console } = await restarter.first(async () => {
      const catalog = await parts.catalog(lab.vivaldiVersion);
      loaded.catalog = catalog;
      this.#facts.catalogVersion = catalog.version;
      return catalog.selectors;
    });
    return { session: { driver, console }, catalog: loaded.catalog as CatalogFile };
  }

  async #checkStagedUpdate(): Promise<void> {
    const { stagedUpdate, report } = this.#parts;
    if (stagedUpdate === undefined || this.#build === null) {
      return;
    }
    const name = 'the lab copy staged no update';
    try {
      const staged = await stagedUpdate(this.#build);
      if (staged.length > 0) {
        report.add([{ name, outcome: 'fail', detail: `staged during the run: ${staged.join(', ')}` }]);
      }
    } catch (error) {
      report.add([{ name, outcome: 'fail', detail: error instanceof Error ? error.message : String(error) }]);
    }
  }

  #collectCrashReports(executable: string, profileDir: string, lab: LabRestart): void {
    this.#cleanup.add(async () => {
      const destination = join(this.#parts.report.directory, 'crashes');
      const wait = this.#parts.crashWait;
      this.#facts.crashReports = await collectProcessReports({ executable, profileDir, destination, lab, now: this.#parts.now ?? Date.now, report: this.#parts.report, ...(wait === undefined ? {} : { wait }) });
    });
  }

  #control(session: Session): LabControl {
    return {
      restart: (): Promise<Driver> => (this.#lab as LabRestart).restart(session),
      privateWindow: (): Promise<PrivateWindow> => (this.#lab as LabRestart).privateWindow(),
      secondWindow: (): Promise<PrivateWindow> => (this.#lab as LabRestart).secondWindow(),
    };
  }

  async #noteWindow(failed: CheckResult[]): Promise<void> {
    const window: LabWindowControl | null = this.#lab?.window ?? null;
    if (window !== null && failed.some((result) => isNoElementFailure(result.detail))) {
      this.#parts.report.addNote(`Window when ${failed[0]?.name ?? 'a check'} found no element: ${await window.describe()}`);
    }
  }

  async #runCheck(check: Check, session: Session): Promise<void> {
    const started = Date.now();
    session.driver.failureShot.take();
    const results = await check.run(session, this.#control(session));
    const durationMs = Date.now() - started;
    results.forEach((result) => (result.durationMs = durationMs));
    this.#parts.report.add(results);
    const failed = results.filter((result: CheckResult) => result.outcome === 'fail');
    await this.#noteWindow(failed);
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
