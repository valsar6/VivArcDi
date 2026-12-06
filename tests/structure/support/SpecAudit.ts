import { SpecHeader } from './SpecHeader.js';
import { SpecIndexRows, type IndexRow } from './SpecIndexRows.js';
import type { SpecFolder } from './SpecFolder.js';

const STATUSES = ['Draft', 'Approved', 'Implemented', 'Superseded'];
const BUILT_STATUSES = ['Approved', 'Implemented'];
const NUMBER = /^\d{3}/;

export class SpecAudit {
  /**
   * Compares the index text with the spec folders and returns one sentence per problem.
   */
  check(indexText: string, folders: readonly SpecFolder[]): string[] {
    const rows = SpecIndexRows.parse(indexText);
    return [
      ...this.missingSpecs(rows, folders),
      ...this.duplicateNumbers(folders),
      ...folders.flatMap((folder) => this.checkFolder(rows, folder)),
    ];
  }

  private missingSpecs(rows: SpecIndexRows, folders: readonly SpecFolder[]): string[] {
    const names = new Set(folders.map((folder) => folder.name));
    return [
      ...rows.folders().filter((name) => !names.has(name)).map((name) => `row for ${name}: no spec.md`),
    ];
  }

  private duplicateNumbers(folders: readonly SpecFolder[]): string[] {
    const byNumber = new Map<string, string[]>();
    for (const { name } of folders) {
      const number = NUMBER.exec(name)?.[0] ?? name;
      byNumber.set(number, [...(byNumber.get(number) ?? []), name]);
    }
    return [...byNumber]
      .filter(([, names]) => names.length > 1)
      .map(([number, names]) => `number ${number} is used by ${names.slice(0, -1).join(', ')} and ${names.at(-1) ?? ''}`);
  }

  private checkFolder(rows: SpecIndexRows, folder: SpecFolder): string[] {
    const row = rows.get(folder.name);
    const problems = row === undefined ? [`${folder.name}: no row in the index`] : [];
    let header: SpecHeader;
    try {
      header = SpecHeader.parse(folder.name, folder.specText);
    } catch (error) {
      return [...problems, error instanceof Error ? error.message : String(error)];
    }
    return [
      ...problems,
      ...this.compareRow(folder.name, row, header),
      ...this.statusProblems(folder.name, header),
      ...this.missingParts(folder, header),
    ];
  }

  private compareRow(name: string, row: IndexRow | undefined, header: SpecHeader): string[] {
    if (row === undefined) {
      return [];
    }
    return [
      ...(row.status === header.status ? [] : [`${name}: header says ${header.status}, index says ${row.status}`]),
      ...(row.phase === header.phase
        ? []
        : [`${name}: header says phase ${header.phase}, index says phase ${row.phase}`]),
    ];
  }

  private statusProblems(name: string, header: SpecHeader): string[] {
    return STATUSES.includes(header.status) ? [] : [`${name}: unknown status ${header.status}`];
  }

  private missingParts(folder: SpecFolder, header: SpecHeader): string[] {
    if (!BUILT_STATUSES.includes(header.status)) {
      return [];
    }
    const missing = [
      ...(header.hasApprovalDate() ? [] : ['approval date']),
      ...(folder.hasDesign ? [] : ['design.md']),
      ...(folder.hasTasks ? [] : ['tasks.md']),
    ];
    return missing.length === 0 ? [] : [`${folder.name}: ${header.status} without ${missing.join(', ')}`];
  }
}
