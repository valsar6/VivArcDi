import { GatedCheck, RootCheck } from '../checks/RootCheck.js';
import { ROOT_CHECK_NAME, RootGate } from '../checks/RootGate.js';
import type { Check } from '../Session.js';
import { ScenarioCheck } from './ScenarioCatalog.js';
import type { Scenario } from './ScenarioCatalog.js';

export interface OrderedChecks {
  root: Check[];
  others: Check[];
}

/**
 * Turns the scenarios into checks: the root check apart, to run first, and the checks that depend on it gated
 * by what it finds. A scenario that is not in the list of dependents runs whatever the root check did.
 *
 * @param scenarios The scenarios to run.
 * @param dependents Names of the scenarios that need the extension popup.
 * @returns The root check, when it is among the scenarios, and every other check in the order of the scenarios.
 */
export function scenarioChecks(scenarios: Scenario[], dependents: readonly string[]): OrderedChecks {
  const gate = new RootGate();
  const root = scenarios.filter(({ name }) => name === ROOT_CHECK_NAME).map((scenario) => new RootCheck(scenario, gate));
  const others = scenarios
    .filter(({ name }) => name !== ROOT_CHECK_NAME)
    .map((scenario) => {
      const check = new ScenarioCheck(scenario);
      return dependents.includes(scenario.name) ? new GatedCheck(scenario.name, check, gate) : check;
    });
  return { root, others };
}
