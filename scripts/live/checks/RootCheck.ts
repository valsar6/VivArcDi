import type { LabControl } from '../LabRestart.js';
import type { CheckResult } from '../Report.js';
import type { Scenario } from '../scenarios/ScenarioCatalog.js';
import { ScenarioCheck } from '../scenarios/ScenarioCatalog.js';
import type { Check, Session } from '../Session.js';
import { ROOT_CHECK_NAME } from './RootGate.js';
import type { RootGate } from './RootGate.js';

/** Vivaldi has just started: its only tab is new, and closing it would log an error that the boot check, which comes next, would read. */
const keepFirstTab = (): Promise<void> => Promise.resolve();

export class RootCheck implements Check {
  #scenario: Scenario;
  #gate: RootGate;

  /**
   * The first check of the run: opens the extension popup and tells the gate why it could not.
   *
   * @param scenario The scenario named {@link ROOT_CHECK_NAME}.
   * @param gate Where the cause of a failure is kept for the dependents.
   */
  constructor(scenario: Scenario, gate: RootGate) {
    this.#scenario = scenario;
    this.#gate = gate;
  }

  /**
   * @param session The running lab Vivaldi.
   * @param lab What the scenario may ask of the lab.
   * @returns One result named after the scenario.
   */
  public async run(session: Session, lab?: LabControl): Promise<CheckResult[]> {
    const gate = this.#gate;
    const watched: Scenario = {
      ...this.#scenario,
      run: async (driver, control) => {
        try {
          await this.#scenario.run(driver, control);
          gate.record(null);
        } catch (error) {
          gate.record(error);
          throw error;
        }
      },
    };
    return new ScenarioCheck(watched, keepFirstTab).run(session, lab);
  }
}

export class GatedCheck implements Check {
  #name: string;
  #inner: Check;
  #gate: RootGate;

  /**
   * A check that depends on the extension popup: skipped, not run, when the root check failed for a recognised cause.
   *
   * @param name The name of the check, as its row of the report.
   * @param inner The check to run when the root check did not fail for a recognised cause.
   * @param gate What the root check recorded.
   */
  constructor(name: string, inner: Check, gate: RootGate) {
    this.#name = name;
    this.#inner = inner;
    this.#gate = gate;
  }

  /**
   * @param session The running lab Vivaldi.
   * @param lab What the scenario may ask of the lab.
   * @returns The results of the inner check, or one `skipped` result that names the root check and the cause.
   */
  public async run(session: Session, lab?: LabControl): Promise<CheckResult[]> {
    const cause = this.#gate.cause;
    if (cause === null) {
      return this.#inner.run(session, lab);
    }
    return [{ name: this.#name, outcome: 'skipped', detail: `skipped: ${ROOT_CHECK_NAME} failed, extensionPopup ${cause}` }];
  }
}
