const KEYWORD = /\b(auto|live|manual)\b:?/g;
const NAME = /(?<!\bin\s)`([^`]+)`/g;

export interface CheckNames {
  readonly auto: string[];
  readonly live: string[];
  readonly manual: string[];
}

export class CheckColumn {
  /**
   * Reads the check column of one acceptance criterion.
   *
   * @param specText The text of a spec.md.
   * @param ac The id of the criterion, for example `AC-12`.
   * @returns The text of the last cell of its row, or undefined when the spec has no such row.
   */
  public static of(specText: string, ac: string): string | undefined {
    const prefix = `| ${ac} |`;
    const line = specText.split('\n').find((candidate) => candidate.startsWith(prefix));
    if (line === undefined) {
      return undefined;
    }
    return line.trimEnd().replace(/\|$/, '').split('|').pop()?.trim();
  }

  /**
   * Splits a check column by its keywords.
   *
   * @param check The text of a check column.
   * @returns The backticked names after `auto:` and `live:` (not those after `in`), and the text after `manual:`.
   */
  public static names(check: string): CheckNames {
    const names: { auto: string[]; live: string[]; manual: string[] } = { auto: [], live: [], manual: [] };
    const marks = [...check.matchAll(KEYWORD)];
    marks.forEach((mark, index) => {
      const keyword = mark[1] as keyof CheckNames;
      const from = mark.index + mark[0].length;
      const segment = check.slice(from, marks[index + 1]?.index ?? check.length);
      if (keyword === 'manual') {
        names.manual.push(segment.replace(/[;\s]+$/, '').trim());
      } else {
        names[keyword].push(...[...segment.matchAll(NAME)].map(([, name]) => name ?? ''));
      }
    });
    return names;
  }
}
