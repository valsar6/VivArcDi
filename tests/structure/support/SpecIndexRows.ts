const SPEC_ROW = /^\|\s*\[[^\]]*\]\(([^/)]+)\/spec\.md\)\s*\|\s*([^|]*?)\s*\|\s*([^|]*?)\s*\|\s*$/gm;

export interface IndexRow {
  readonly phase: string;
  readonly status: string;
}

export class SpecIndexRows {
  private constructor(private readonly rows: ReadonlyMap<string, IndexRow>) {}

  /**
   * Reads the spec rows of the index; lines that are not spec rows are ignored.
   */
  static parse(text: string): SpecIndexRows {
    const rows = new Map<string, IndexRow>();
    for (const [, folder, phase, status] of text.matchAll(SPEC_ROW)) {
      if (folder !== undefined && phase !== undefined && status !== undefined) {
        rows.set(folder, { phase, status });
      }
    }
    return new SpecIndexRows(rows);
  }

  /**
   * Returns the folder names that have a row.
   */
  folders(): string[] {
    return [...this.rows.keys()];
  }

  /**
   * Returns the row of a folder, or undefined when it has none.
   */
  get(folder: string): IndexRow | undefined {
    return this.rows.get(folder);
  }
}
