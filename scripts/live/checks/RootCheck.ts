import type { CheckResult } from '../Report.js';
import type { Scenario } from '../scenarios/ScenarioCatalog.js';
import { ScenarioCheck } from '../scenarios/ScenarioCatalog.js';
import type { Check, Session } from '../Session.js';
import { ROOT_CHECK_NAME } from './RootGate.js';
import type { RootGate } from './RootGate.js';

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
   * @returns One result named after the scenario.
   */
  public async run(session: Session): Promise<CheckResult[]> {
    const gate = this.#gate;
    const watched: Scenario = {
      ...this.#scenario,
      run: async (driver) => {
        try {
          await this.#scenario.run(driver);
          gate.record(null);
        } catch (error) {
          gate.record(error);
          throw error;
        }
      },
    };
    return new ScenarioCheck(watched).run(session);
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
   * @returns The results of the inner check, or one `skipped` result that names the root check and the cause.
   */
  public async run(session: Session): Promise<CheckResult[]> {
    const cause = this.#gate.cause;
    if (cause === null) {
      return this.#inner.run(session);
    }
    return [{ name: this.#name, outcome: 'skipped', detail: `skipped: ${ROOT_CHECK_NAME} failed, extensionPopup ${cause}` }];
  }
}
