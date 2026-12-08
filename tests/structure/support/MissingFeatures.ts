import { SpecIndexRows, type IndexRow } from './SpecIndexRows.js';
import type { SpecFolder } from './SpecFolder.js';

interface FeatureRow {
  readonly folder: string;
  readonly status: string;
  readonly criteria: readonly string[];
}

const ROW = /^\|\s*([^|]*?)\s*\|\s*([^|]*?)\s*\|\s*([^|]*?)\s*\|\s*([^|]*?)\s*\|\s*([^|]*?)\s*\|\s*$/gm;
const EXCEPTION_ROW = /^\|\s*([^|]*?)\s*\|\s*([^|]*?)\s*\|\s*$/gm;
const SPEC_LINK = /\]\(\.\.\/specs\/([^/)]+)\/spec\.md\)/;
const CRITERION = /^(\d{3})\/(AC-\d+[a-z]?)$/;
const CRITERION_ROW = /^\|\s*(AC-\d+[a-z]?)\s*\|/gm;
const NO_CRITERIA = /^[–-]$/;
const PHASES = ['1', '2', '3', '4', '5'];
const MISSING_STATUSES = ['Draft', 'Approved'];
const IN_PROGRESS = 'In progress';

export class MissingFeatures {
  private constructor(
    private readonly features: readonly FeatureRow[],
    private readonly exceptions: ReadonlySet<string>,
  ) {}

  /**
   * Reads the two tables of docs/not-yet.md; prose and headings are ignored.
   */
  static parse(text: string): MissingFeatures {
    return new MissingFeatures(parseFeatures(section(text, 'Missing features')), parseExceptions(text));
  }

  /**
   * Reports a row that disagrees with the index, a row that is not missing, a folder that does not exist,
   * an unbuilt spec without a row, and a criterion that does not exist.
   *
   * @param indexText The text of specs/README.md.
   * @param folders The spec folders on disk.
   */
  problems(indexText: string, folders: readonly SpecFolder[]): string[] {
    const index = SpecIndexRows.parse(indexText);
    return [
      ...this.features.flatMap((row) => rowProblems(row, index, folders)),
      ...this.unlisted(index),
    ];
  }

  private unlisted(index: SpecIndexRows): string[] {
    const listed = new Set(this.features.map((row) => row.folder));
    return index.folders().flatMap((folder) => this.unlistedProblem(index.get(folder), folder, listed));
  }

  private unlistedProblem(row: IndexRow | undefined, folder: string, listed: ReadonlySet<string>): string[] {
    const missing =
      row !== undefined && !listed.has(folder) && !this.exceptions.has(folder) && isUnbuilt(row);
    return missing ? [`${folder}: ${row.status} and not in the missing features page`] : [];
  }
}

function isUnbuilt(row: IndexRow): boolean {
  return PHASES.includes(row.phase) && MISSING_STATUSES.includes(row.status);
}

function rowProblems(row: FeatureRow, index: SpecIndexRows, folders: readonly SpecFolder[]): string[] {
  const folder = folders.find((candidate) => candidate.name === row.folder);
  return [
    ...(folder === undefined ? [`${row.folder}: no such spec folder`] : []),
    ...statusProblems(row, index.get(row.folder)),
    ...(folder === undefined ? [] : criteriaProblems(row, folder)),
  ];
}

function statusProblems(row: FeatureRow, indexRow: IndexRow | undefined): string[] {
  if (indexRow === undefined) {
    return [];
  }
  const expected = row.status === IN_PROGRESS ? 'Approved' : row.status;
  return [
    ...(indexRow.status === expected
      ? []
      : [`${row.folder}: the page says ${row.status}, the index says ${indexRow.status}`]),
    ...(MISSING_STATUSES.includes(indexRow.status) ? [] : [`${row.folder}: a status that is not missing`]),
  ];
}

function criteriaProblems(row: FeatureRow, folder: SpecFolder): string[] {
  const number = /^(\d{3})-/.exec(folder.name)?.[1];
  const ids = criteriaIds(folder.specText);
  return row.criteria.flatMap((criterion) => criterionProblems(folder.name, number, criterion, ids));
}

function criterionProblems(
  folder: string,
  number: string | undefined,
  criterion: string,
  ids: readonly string[],
): string[] {
  const cited = CRITERION.exec(criterion);
  const exists = cited !== null && cited[1] === number && ids.includes(cited[2] ?? '');
  return exists ? [] : [`${folder}: ${criterion} does not exist`];
}

function criteriaIds(specText: string): string[] {
  return [...specText.matchAll(CRITERION_ROW)].map(([, id]) => id ?? '');
}

function parseFeatures(text: string): FeatureRow[] {
  const rows: FeatureRow[] = [];
  for (const [, feature, , spec, status, criteria] of text.matchAll(ROW)) {
    const folder = feature === undefined || spec === undefined ? undefined : folderOf(spec);
    if (folder !== undefined && status !== undefined) {
      rows.push({ folder, status, criteria: parseCriteria(criteria ?? '') });
    }
  }
  return rows;
}

function parseExceptions(text: string): Set<string> {
  const folders = new Set<string>();
  for (const [, spec] of section(text, 'Not an Arc feature').matchAll(EXCEPTION_ROW)) {
    const folder = spec === undefined ? undefined : folderOf(spec);
    if (folder !== undefined) {
      folders.add(folder);
    }
  }
  return folders;
}

function parseCriteria(cell: string): string[] {
  const text = cell.trim();
  return NO_CRITERIA.test(text) ? [] : text.split(',').map((item) => item.trim()).filter((item) => item !== '');
}

function folderOf(cell: string): string | undefined {
  return SPEC_LINK.exec(cell)?.[1];
}

function section(text: string, heading: string): string {
  const parts = text.split(/^## /m);
  return parts.find((part) => part.split('\n', 1)[0]?.trim() === heading) ?? '';
}
