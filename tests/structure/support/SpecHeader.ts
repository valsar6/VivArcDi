const ROW = /^\|\s*([^|]+?)\s*\|\s*([^|]*?)\s*\|\s*$/gm;
const NO_DATE = /^[–-]/;

export class SpecHeader {
  private constructor(
    readonly status: string,
    readonly phase: string,
    readonly approved: string,
  ) {}

  /**
   * Reads the header table of one spec.md; throws a sentence naming the folder when the Status or Phase row is missing.
   */
  static parse(folder: string, text: string): SpecHeader {
    const values = new Map<string, string>();
    for (const [, key, value] of text.matchAll(ROW)) {
      if (key !== undefined && value !== undefined && !values.has(key)) {
        values.set(key, value);
      }
    }
    return new SpecHeader(
      SpecHeader.required(folder, values, 'Status'),
      SpecHeader.required(folder, values, 'Phase'),
      values.get('Approved') ?? '',
    );
  }

  private static required(folder: string, values: ReadonlyMap<string, string>, key: string): string {
    const value = values.get(key);
    if (value === undefined || value === '') {
      throw new Error(`${folder}: header has no ${key} row`);
    }
    return value;
  }

  /**
   * Tells whether the header carries an approval date.
   */
  hasApprovalDate(): boolean {
    return this.approved !== '' && !NO_DATE.test(this.approved);
  }
}
