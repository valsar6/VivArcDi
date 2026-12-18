import { CheckColumn } from './CheckColumn.js';
import type { AnnexRow } from './ConversionAnnex.js';

export interface AuditProfile {
  readonly states: readonly string[];
  readonly rows: number;
  readonly rowsPerSpec: Readonly<Record<string, number>>;
  readonly splitCriteria: readonly string[];
}

/**
 * The counts, states and split criteria of the annex of wave 1 (spec 110).
 */
export const WAVE_1: AuditProfile = {
  states: ['Planned', 'Converted', 'Converted, part manual', 'Kept manual'],
  rows: 64,
  rowsPerSpec: { '000': 5, '001': 8, '002': 10, '009': 10, '012': 11, '015': 5, '028': 8, '032': 7 },
  splitCriteria: ['001/AC-18', '002/AC-5', '002/AC-6', '009/AC-14', '009/AC-32', '012/AC-39', '012/AC-27', '032/AC-11'],
};

/**
 * The counts, states and split criteria of the annex of wave 2 (spec 112).
 */
export const WAVE_2: AuditProfile = {
  states: ['Planned', 'Deferred', 'Converted', 'Converted, part manual', 'Kept manual'],
  rows: 17,
  rowsPerSpec: {
    '003': 1,
    '004': 1,
    '007': 1,
    '010': 1,
    '011': 1,
    '014': 2,
    '019': 1,
    '020': 1,
    '027': 1,
    '029': 1,
    '040': 1,
    '042': 1,
    '051': 1,
    '056': 1,
    '059': 1,
    '074': 1,
  },
  splitCriteria: ['020/AC-12'],
};

const MANUAL_PART = 'manual part:';

export interface KnownChecks {
  readonly auto: ReadonlySet<string>;
  readonly live: ReadonlySet<string>;
}

export class ConversionAudit {
  /**
   * The criteria that the annex marks as split.
   */
  public static readonly SPLIT: readonly string[] = WAVE_1.splitCriteria;

  readonly #rows: readonly AnnexRow[];
  readonly #specs: ReadonlyMap<string, string>;
  readonly #profile: AuditProfile;

  /**
   * @param rows The rows of the annex.
   * @param specs The text of each spec.md, by spec number.
   * @param profile The counts, states and split criteria of the wave; wave 1 by default.
   */
  constructor(rows: readonly AnnexRow[], specs: ReadonlyMap<string, string>, profile: AuditProfile = WAVE_1) {
    this.#rows = rows;
    this.#specs = specs;
    this.#profile = profile;
  }

  /**
   * Looks for converted rows whose check column names a test or scenario that does not exist.
   *
   * @param known The names of the tests and of the live scenarios that exist.
   * @returns One line per problem, naming `spec/AC`.
   */
  public missingNames(known: KnownChecks): string[] {
    return this.#converted().flatMap((row) => {
      const check = this.#check(row);
      if (check === undefined) {
        return [`${id(row)}: the spec has no such criterion`];
      }
      const { auto, live } = CheckColumn.names(check);
      if (auto.length + live.length === 0) {
        return [`${id(row)}: names no auto or live check`];
      }
      return [
        ...auto.filter((name) => !known.auto.has(name)).map((name) => `${id(row)}: auto: ${name}`),
        ...live.filter((name) => !known.live.has(name)).map((name) => `${id(row)}: live: ${name}`),
      ];
    });
  }

  /**
   * Looks for converted rows that keep `manual` for more than the part the annex names.
   *
   * @returns One line per problem, naming `spec/AC`.
   */
  public manualProblems(): string[] {
    return this.#converted().flatMap((row) => {
      const manual = CheckColumn.names(this.#check(row) ?? '').manual;
      return row.state === 'Converted' ? whole(row, manual) : part(row, manual);
    });
  }

  /**
   * Looks for deferred rows whose source check no longer says `manual`.
   *
   * @returns One line per problem, naming `spec/AC`.
   */
  public deferredProblems(): string[] {
    return this.#rows
      .filter((row) => row.state === 'Deferred')
      .flatMap((row) => {
        const check = this.#check(row);
        if (check === undefined) {
          return [`${id(row)}: the spec has no such criterion`];
        }
        return CheckColumn.names(check).manual.length === 0 ? [`${id(row)}: deferred but the check no longer says manual`] : [];
      });
  }

  /**
   * Looks for what is wrong with the table of the annex itself.
   *
   * @returns One line per problem.
   */
  public annexProblems(): string[] {
    return [...this.#counts(), ...this.#repeats(), ...this.#rowProblems()];
  }

  #converted(): AnnexRow[] {
    return this.#rows.filter((row) => row.state.startsWith('Converted'));
  }

  #check(row: AnnexRow): string | undefined {
    return CheckColumn.of(this.#specs.get(row.spec) ?? '', row.ac);
  }

  #counts(): string[] {
    const total = this.#rows.length === this.#profile.rows ? [] : [`the annex has ${this.#rows.length} rows, not ${this.#profile.rows}`];
    const perSpec = Object.entries(this.#profile.rowsPerSpec).flatMap(([spec, expected]) => {
      const found = this.#rows.filter((row) => row.spec === spec).length;
      return found === expected ? [] : [`spec ${spec} has ${found} rows, not ${expected}`];
    });
    return [...total, ...perSpec];
  }

  #repeats(): string[] {
    const seen = new Set<string>();
    return this.#rows.flatMap((row) => (seen.size === seen.add(id(row)).size ? [`${id(row)} repeats`] : []));
  }

  #rowProblems(): string[] {
    return this.#rows.flatMap((row) => {
      const problems = [
        ...(this.#check(row) === undefined ? [`${id(row)}: the spec has no such criterion`] : []),
        ...(row.closest === '' ? [`${id(row)}: the closest column is empty`] : []),
        ...(this.#profile.states.includes(row.state) ? [] : [`${id(row)}: unknown state ${row.state}`]),
        ...(this.#profile.splitCriteria.includes(id(row)) && !row.notes.includes('split:') ? [`${id(row)}: the notes have no split:`] : []),
      ];
      return problems;
    });
  }
}

function id(row: AnnexRow): string {
  return `${row.spec}/${row.ac}`;
}

function whole(row: AnnexRow, manual: string[]): string[] {
  return manual.length === 0 ? [] : [`${id(row)}: converted but the check still says manual`];
}

function part(row: AnnexRow, manual: string[]): string[] {
  const text = manual.find((each) => each !== '');
  if (text === undefined) {
    return [`${id(row)}: part manual but the check has no manual: text`];
  }
  const noted = row.notes.toLowerCase().split(MANUAL_PART)[1] ?? '';
  return noted.includes(text.toLowerCase().replace(/\.$/, '')) ? [] : [`${id(row)}: the annex notes do not say ${MANUAL_PART} ${text}`];
}
