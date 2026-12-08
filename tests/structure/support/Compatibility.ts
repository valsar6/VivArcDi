import { SelectorCatalog } from '../../../src/core/dom/SelectorCatalog.js';

export interface SupportedVersion {
  readonly version: string;
  readonly channel: string;
  readonly selector: string;
}

const ROW = /^\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|\s*$/gm;
const VERSION = /^\d+\.\d+\.\d+\.\d+$/;
const CHANNEL = /^(stable|snapshot)$/;
const SELECTOR = /^\d+\.\d+$/;
const NO_SELECTOR = 'no selector file in src/selectors/index.json covers it';

export class Compatibility {
  private constructor(private readonly entries: readonly SupportedVersion[]) {}

  /**
   * Reads the version table of docs/compatibility.md; rows of other tables are ignored.
   */
  static parse(text: string): Compatibility {
    const entries: SupportedVersion[] = [];
    for (const [, version, channel, selector] of text.matchAll(ROW)) {
      if (
        version !== undefined &&
        channel !== undefined &&
        selector !== undefined &&
        VERSION.test(version) &&
        CHANNEL.test(channel) &&
        SELECTOR.test(selector)
      ) {
        entries.push({ version, channel, selector });
      }
    }
    return new Compatibility(entries);
  }

  /**
   * @returns The supported versions the page lists.
   */
  rows(): readonly SupportedVersion[] {
    return this.entries;
  }

  /**
   * Reports a supported version no selector file covers, and a row that names another file than the covering one.
   *
   * @param available The selector file names of src/selectors/index.json.
   */
  problems(available: readonly string[]): string[] {
    return this.entries.flatMap((row) => coverageProblems(row, available));
  }
}

function coverageProblems(row: SupportedVersion, available: readonly string[]): string[] {
  const covering = SelectorCatalog.bestMatch([...available], row.version);
  if (covering === null) {
    return [`${row.version}: ${NO_SELECTOR}`];
  }
  return covering === row.selector
    ? []
    : [`${row.version}: the row names ${row.selector}, but the covering file is ${covering}`];
}
