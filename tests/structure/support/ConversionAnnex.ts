const ANNEX_HEADING = /^## Annex: wave 1\s*$/m;
const NEXT_HEADING = /^## /m;
const ROW = /^\|\s*\[(\d{3})\/(AC-\d+)\]\([^)]*\)\s*\|[^|]*\|([^|]*)\|([^|]*)\|([^|]*)\|\s*$/gm;

export interface AnnexRow {
  readonly spec: string;
  readonly ac: string;
  readonly closest: string;
  readonly notes: string;
  readonly state: string;
}

export class ConversionAnnex {
  /**
   * Reads the rows of the table under the heading `## Annex: wave 1`; text outside that section is ignored.
   *
   * @param text The text of the spec 110 spec.md.
   * @returns The rows in the order of the table, or none when the text has no annex.
   */
  public static parse(text: string): AnnexRow[] {
    const heading = ANNEX_HEADING.exec(text);
    if (heading === null) {
      return [];
    }
    const section = text.slice(heading.index + heading[0].length);
    const end = NEXT_HEADING.exec(section);
    const body = end === null ? section : section.slice(0, end.index);
    return [...body.matchAll(ROW)].map(([, spec, ac, closest, notes, state]) => ({
      spec: spec ?? '',
      ac: ac ?? '',
      closest: (closest ?? '').trim(),
      notes: (notes ?? '').trim(),
      state: (state ?? '').trim(),
    }));
  }
}
