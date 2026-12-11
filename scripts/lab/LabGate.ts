import { runName } from './LabPlan.js';
import type { LabPlan, RunOutcome } from './LabPlan.js';

const green = (outcome: RunOutcome | undefined): boolean =>
  outcome !== undefined
  && outcome.finished
  && outcome.results.length > 0
  && outcome.results.every((result) => result.outcome !== 'fail' && result.outcome !== 'skipped');

export class LabGate {
  /**
   * Decides whether the `main` runs of a pull request run are needed (spec 106, FR-6).
   *
   * @param plan The plan of the workflow run.
   * @param refOutcomes The outcomes the `ref` jobs saved.
   * @returns False when the plan holds no `main` job, or when it is a pull request run and every planned
   * `ref` run finished with results, no failure and no skipped check; true otherwise.
   */
  public static mainNeeded(plan: LabPlan, refOutcomes: readonly RunOutcome[]): boolean {
    if (!plan.jobs.some((job) => job.side === 'main')) {
      return false;
    }
    if (plan.trigger === 'dispatch') {
      return true;
    }
    const byName = new Map(refOutcomes.map((outcome) => [outcome.name, outcome]));
    const refRuns = plan.jobs.filter((job) => job.side === 'ref').flatMap((job) => job.runs.map((run) => runName(plan, job, run)));
    return !refRuns.every((name) => green(byName.get(name)));
  }
}
