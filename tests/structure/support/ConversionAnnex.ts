const WAVE_1_HEADING = '## Annex: wave 1';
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
   * Reads the rows of the table under a heading; text outside that section is ignored.
   *
   * @param text The text of the spec.md that holds the annex.
   * @param heading The heading line of the annex, `## Annex: wave 1` by default.
   * @returns The rows in the order of the table, or none when the text has no annex.
   */
  public static parse(text: string, heading: string = WAVE_1_HEADING): AnnexRow[] {
    const found = new RegExp(`^${escape(heading)}\\s*$`, 'm').exec(text);
    if (found === null) {
      return [];
    }
    const section = text.slice(found.index + found[0].length);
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

function escape(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
