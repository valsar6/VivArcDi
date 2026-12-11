import { runName } from './LabPlan.js';
import type { LabPlan, RunOutcome, Side } from './LabPlan.js';

export type RowClass = 'broken' | 'fixed' | 'intermittent' | 'skipped' | 'failing' | 'new' | 'removed' | 'pass' | 'not finished';

export interface Tally {
  passes: number;
  runs: number;
  skipped: number;
}

export interface Comparison {
  compare: boolean;
  mainNeeded: boolean;
  mainFinishedRuns: number;
}

interface Row {
  name: string;
  ref: Tally | null;
  main: Tally | null;
  rowClass: RowClass;
}

const CLASS_ORDER: readonly RowClass[] = ['broken', 'not finished', 'intermittent', 'skipped', 'failing', 'new', 'removed', 'fixed', 'pass'];
const SHORT_SHA = 8;
const NONE = '–';
const NO_RESULT_DETAIL = 'the lab job left no result';

const passesAll = (tally: Tally): boolean => tally.passes === tally.runs;
const failsAll = (tally: Tally): boolean => tally.passes === 0;
const skippedAll = (tally: Tally): boolean => tally.skipped === tally.runs;
const mixed = (tally: Tally | null): boolean => tally !== null && !passesAll(tally) && !failsAll(tally);

function compared({ compare, mainNeeded, mainFinishedRuns }: Comparison): boolean {
  return compare && mainNeeded && mainFinishedRuns > 0;
}

function sideClass(ref: Tally, main: Tally): RowClass | null {
  if (passesAll(main) && failsAll(ref)) {
    return 'broken';
  }
  return failsAll(main) && passesAll(ref) ? 'fixed' : null;
}

function cell(tally: Tally | null): string {
  if (tally === null) {
    return NONE;
  }
  if (skippedAll(tally)) {
    return 'skipped';
  }
  return tally.skipped === 0 ? `${tally.passes}/${tally.runs}` : `${tally.passes}/${tally.runs} (${tally.skipped} skipped)`;
}

const escaped = (name: string): string => name.replaceAll('|', '\\|');
const notFinishedName = (outcome: RunOutcome): string => `run ${outcome.side} ${outcome.kind} ${outcome.run}: ${outcome.stage ?? 'no result'}`;

export class LabTable {
  /**
   * Classifies one check from its passes on each side (spec 106, FR-11).
   *
   * @param ref The passes and runs on `ref`, or null when no run of `ref` holds the check.
   * @param main The passes and runs on `main`, or null when no run of `main` holds the check.
   * @param comparison Whether `main` was asked for, needed by the gate, and how many of its runs finished;
   * without all three, `main` is ignored and the class comes from `ref` alone.
   * @returns The class of the row; `skipped` when every run of `ref` skipped the check, whatever `main` did.
   */
  public static classify(ref: Tally | null, main: Tally | null, comparison: Comparison): RowClass {
    if (ref !== null && skippedAll(ref)) {
      return 'skipped';
    }
    if (!compared(comparison)) {
      return ref === null ? 'removed' : LabTable.#alone(ref);
    }
    if (ref === null || main === null) {
      return ref === null ? 'removed' : 'new';
    }
    return LabTable.#both(ref, main);
  }

  /**
   * Writes the summary of a lab run: the title, the build, the counts, one row per check and per run that
   * did not finish (spec 106, FR-10, FR-14).
   *
   * @param plan The plan of the run.
   * @param outcomes The outcomes the lab jobs saved.
   * @param runUrl The page of the workflow run.
   * @param mainNeeded False when the gate skipped the `main` runs.
   * @returns Markdown ending with one newline.
   */
  public static render(plan: LabPlan, outcomes: readonly RunOutcome[], runUrl: string, mainNeeded: boolean): string {
    const all = LabTable.#completed(plan, outcomes, mainNeeded);
    const done = all.filter((outcome) => outcome.finished);
    const comparison = { compare: plan.compare, mainNeeded, mainFinishedRuns: done.filter((item) => item.side === 'main').length };
    const rows = [...LabTable.#checkRows(done, comparison), ...all.filter((item) => !item.finished).map(LabTable.#stoppedRow)];
    rows.sort((a, b) => CLASS_ORDER.indexOf(a.rowClass) - CLASS_ORDER.indexOf(b.rowClass) || a.name.localeCompare(b.name));
    const withMain = compared(comparison);
    const details = all.filter((item) => !item.finished).map((item) => `- ${escaped(notFinishedName(item))}: ${item.detail}`);
    return [
      LabTable.#title(plan, withMain),
      '',
      LabTable.#facts(plan, runUrl, comparison),
      '',
      LabTable.#counts(rows),
      '',
      ...LabTable.#table(rows, withMain),
      ...(details.length > 0 ? ['', ...details] : []),
    ].join('\n') + '\n';
  }

  static #both(ref: Tally, main: Tally): RowClass {
    if (skippedAll(main)) {
      return LabTable.#alone(ref);
    }
    if (mixed(ref) || mixed(main)) {
      return 'intermittent';
    }
    return sideClass(ref, main) ?? (failsAll(ref) && failsAll(main) ? 'failing' : 'pass');
  }

  static #alone(ref: Tally): RowClass {
    if (mixed(ref)) {
      return 'intermittent';
    }
    return failsAll(ref) ? 'failing' : 'pass';
  }

  static #completed(plan: LabPlan, outcomes: readonly RunOutcome[], mainNeeded: boolean): RunOutcome[] {
    const names = new Set(outcomes.map((outcome) => outcome.name));
    const missing = plan.jobs
      .filter((job) => job.side === 'ref' || mainNeeded)
      .flatMap((job) => job.runs.map((run) => ({ job, run, name: runName(plan, job, run) })))
      .filter(({ name }) => !names.has(name))
      .map(({ job, run, name }): RunOutcome => ({
        name, side: job.side, kind: job.kind, run, commit: job.commit,
        finished: false, stage: 'no result', detail: NO_RESULT_DETAIL, results: [],
      }));
    return [...outcomes, ...missing];
  }

  static #checkRows(done: readonly RunOutcome[], comparison: Comparison): Row[] {
    const tallies = new Map<string, Record<Side, Tally | null>>();
    for (const outcome of done) {
      for (const { name, outcome: result } of outcome.results.filter((item) => item.outcome !== 'not checked')) {
        const sides = tallies.get(name) ?? { ref: null, main: null };
        const tally = sides[outcome.side] ?? { passes: 0, runs: 0, skipped: 0 };
        sides[outcome.side] = {
          passes: tally.passes + (result === 'pass' ? 1 : 0),
          runs: tally.runs + 1,
          skipped: tally.skipped + (result === 'skipped' ? 1 : 0),
        };
        tallies.set(name, sides);
      }
    }
    return [...tallies].map(([name, { ref, main }]) => ({ name, ref, main, rowClass: LabTable.classify(ref, main, comparison) }));
  }

  static #stoppedRow(outcome: RunOutcome): Row {
    return { name: notFinishedName(outcome), ref: null, main: null, rowClass: 'not finished' };
  }

  static #title(plan: LabPlan, withMain: boolean): string {
    const ref = `## Live lab: ${plan.ref} (${plan.refCommit.slice(0, SHORT_SHA)})`;
    return withMain ? `${ref} vs main (${(plan.mainCommit ?? '').slice(0, SHORT_SHA)})` : ref;
  }

  static #facts(plan: LabPlan, runUrl: string, comparison: Comparison): string {
    const fullRuns = plan.jobs.filter((job) => job.side === 'ref' && job.kind === 'full').length;
    const parts = [
      ...(plan.selection.length > 0 ? [`${plan.selection.join('; ')} x${plan.repeat}`] : []),
      ...(fullRuns > 0 ? [`full catalog x${fullRuns}`] : []),
    ];
    const facts = `Vivaldi ${plan.channel} ${plan.vivaldiVersion}. Selection: ${parts.join(', ')}. [Run](${runUrl})`;
    const why = LabTable.#mainNote(comparison);
    return why === null ? facts : `${facts}\n\n${why}`;
  }

  static #mainNote({ compare, mainNeeded, mainFinishedRuns }: Comparison): string | null {
    if (!compare) {
      return 'main: not compared';
    }
    if (!mainNeeded) {
      return 'main: not run, every ref run passed';
    }
    return mainFinishedRuns === 0 ? 'main: no finished run' : null;
  }

  static #counts(rows: readonly Row[]): string {
    const counts = CLASS_ORDER.map((rowClass) => [rowClass, rows.filter((row) => row.rowClass === rowClass).length] as const);
    const named = counts.filter(([, count]) => count > 0).map(([rowClass, count]) => `${rowClass} ${count}`);
    return named.length > 0 ? named.join(', ') : 'no check ran';
  }

  static #table(rows: readonly Row[], withMain: boolean): string[] {
    const header = withMain ? ['| Check | ref | main | Class |', '|---|---|---|---|'] : ['| Check | ref | Class |', '|---|---|---|'];
    const body = rows.map((row) => {
      const cells = withMain ? [cell(row.ref), cell(row.main)] : [cell(row.ref)];
      return `| ${escaped(row.name)} | ${cells.join(' | ')} | ${row.rowClass} |`;
    });
    return [...header, ...body];
  }
}
