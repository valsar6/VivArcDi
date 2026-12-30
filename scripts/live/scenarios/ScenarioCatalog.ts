import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Driver } from '../Driver.js';
import type { LabControl } from '../LabRestart.js';
import type { CheckResult } from '../Report.js';
import type { Check, Session } from '../Session.js';

export interface Scenario {
  name: string;
  spec: string;
  run(driver: Driver, lab: LabControl): Promise<void>;
}

export interface ScenarioFile {
  file: string;
  scenario: Scenario;
}

const SCENARIO_SUFFIX = '.live.ts';
const NO_RESTART: LabControl = {
  restart: () => Promise.reject(new Error('this run cannot restart Vivaldi')),
  privateWindow: () => Promise.reject(new Error('this run cannot open a private window')),
  secondWindow: () => Promise.reject(new Error('this run cannot open a second window')),
};

export class ScenarioCheck implements Check {
  #scenario: Scenario;

  /**
   * Runs one scenario from a single tab in the first workspace.
   *
   * @param scenario The scenario.
   */
  constructor(scenario: Scenario) {
    this.#scenario = scenario;
  }

  /**
   * @param session The running lab Vivaldi; a restart replaces its driver.
   * @param lab What the scenario may ask of the lab; a run that cannot restart Vivaldi refuses.
   * @returns One result named after the scenario.
   */
  public async run(session: Session, lab: LabControl = NO_RESTART): Promise<CheckResult[]> {
    const { name, spec } = this.#scenario;
    try {
      await session.driver.reset();
      const before = await session.driver.evaluate<string>(`(async () => {
        const names = await new Promise((resolve) => vivaldi.prefs.get('vivaldi.workspaces.list', (r) => resolve((r.value ?? r ?? []).map((e) => e.name))));
        const tabs = await chrome.tabs.query({});
        return JSON.stringify({ names, tabs: tabs.map((t) => (t.active ? '*' : '') + (t.url || t.pendingUrl || '')) });
      })()`).catch((error: unknown) => 'unreadable ' + String(error));
      session.driver.note(`diag start "${name}": ${before}`);
      await this.#scenario.run(session.driver, lab);
      return [{ name, outcome: 'pass', detail: `spec ${spec}` }];
    } catch (error) {
      return [{ name, outcome: 'fail', detail: error instanceof Error ? error.message : String(error) }];
    }
  }
}

export class ScenarioCatalog {
  /**
   * Loads every `*.live.ts` file of a folder; each default-exports a {@link Scenario}.
   *
   * @param folder Usually `tests/live/scenarios`.
   * @returns The scenarios, sorted by file name.
   */
  public static async load(folder: string): Promise<Scenario[]> {
    return (await ScenarioCatalog.loadFiles(folder)).map(({ scenario }) => scenario);
  }

  /**
   * Loads every `*.live.ts` file of a folder with the name of its file.
   *
   * @param folder Usually `tests/live/scenarios`.
   * @returns The file names and their scenarios, sorted by file name.
   */
  public static async loadFiles(folder: string): Promise<ScenarioFile[]> {
    const files = (await readdir(folder)).filter((file) => file.endsWith(SCENARIO_SUFFIX)).sort();
    return Promise.all(
      files.map(async (file) => {
        const module = (await import(pathToFileURL(join(folder, file)).href)) as { default: Scenario };
        return { file, scenario: module.default };
      }),
    );
  }

  /**
   * @param scenarios All scenarios.
   * @param only Scenario names or spec numbers to keep; empty keeps all.
   * @returns The scenarios that match.
   */
  public static select(scenarios: Scenario[], only: string[]): Scenario[] {
    return only.length === 0 ? scenarios : scenarios.filter((item) => only.includes(item.name) || only.includes(item.spec));
  }

  /**
   * @param scenarios All scenarios.
   * @param only Scenario names or spec numbers asked for.
   * @returns The entries of `only`, in their order, that are neither a scenario name nor a scenario spec.
   */
  public static unmatched(scenarios: ReadonlyArray<Pick<Scenario, 'name' | 'spec'>>, only: readonly string[]): string[] {
    return only.filter((entry) => !scenarios.some((item) => item.name === entry || item.spec === entry));
  }
}
