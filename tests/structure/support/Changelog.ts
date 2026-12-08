interface Heading {
  readonly version: string;
  readonly line: number;
  readonly anchor: string | undefined;
}

interface ChangelogEntry {
  readonly version: string;
  readonly problems: readonly string[];
}

interface FoundHeadings {
  readonly headings: readonly Heading[];
  readonly problems: readonly string[];
}

const ANCHOR = /^<a id="([^"]+)"><\/a>$/;
const TITLE = /^## (.*)$/;
const VERSION_TITLE = /^\[(\d+\.\d+\.\d+)\] - \d{4}-\d{2}-\d{2}$/;
const SECTION = /^### (Added|Changed|Fixed|Removed)$/;
const ITEM = /^- /;
const MARKDOWN_TARGET = /\]\((https?:\/\/[^)\s]+)\)/g;
const RELEASES_ORIGIN = 'https://github.com';
const RELEASES_PATH = '/valsar6/VivArcDi/releases';

export class Changelog {
  private constructor(
    private readonly entries: readonly ChangelogEntry[],
    private readonly headingProblems: readonly string[],
    private readonly beforeBeta: boolean,
  ) {}

  /**
   * Reads the entries of CHANGELOG.md; every level-2 heading is an entry.
   */
  static parse(text: string): Changelog {
    const lines = text.split('\n');
    const found = parseHeadings(lines);
    return new Changelog(buildEntries(lines, found.headings), found.problems, linksReleases(lines, found.headings));
  }

  /**
   * @returns The versions of the entries, in the order the file lists them.
   */
  versions(): readonly string[] {
    return this.entries.map((entry) => entry.version);
  }

  /**
   * Reports a heading that is not a version, a repeated or out-of-order version, a wrong first entry,
   * an entry without its anchor, section or item, and a missing "Before the beta" line.
   *
   * @param packageVersion The version of package.json.
   */
  problems(packageVersion: string): string[] {
    const versions = this.versions();
    return [
      ...this.headingProblems,
      ...firstEntryProblems(versions, packageVersion),
      ...duplicateProblems(versions),
      ...orderProblems(versions),
      ...this.entries.flatMap((entry) => entry.problems),
      ...(this.beforeBeta ? [] : ['the "Before the beta" line is missing']),
    ];
  }
}

function parseHeadings(lines: readonly string[]): FoundHeadings {
  const headings: Heading[] = [];
  const problems: string[] = [];
  let anchor: string | undefined;
  lines.forEach((line, index) => {
    const anchorMatch = ANCHOR.exec(line);
    if (anchorMatch !== null) {
      anchor = anchorMatch[1];
      return;
    }
    const title = TITLE.exec(line);
    if (title === null) {
      return;
    }
    const text = title[1] ?? '';
    const version = VERSION_TITLE.exec(text);
    if (version === null) {
      problems.push(`## ${text} is not a version entry`);
    } else {
      headings.push({ version: version[1] ?? '', line: index, anchor });
    }
    anchor = undefined;
  });
  return { headings, problems };
}

function buildEntries(lines: readonly string[], headings: readonly Heading[]): ChangelogEntry[] {
  return headings.map((heading, position) => {
    const end = headings[position + 1]?.line ?? lines.length;
    return { version: heading.version, problems: entryProblems(heading, lines.slice(heading.line + 1, end)) };
  });
}

function entryProblems(heading: Heading, body: readonly string[]): string[] {
  const sections = body.filter((line) => SECTION.test(line)).length;
  const items = body.filter((line) => ITEM.test(line)).length;
  return [
    ...anchorProblems(heading),
    ...(sections === 0 ? [`${heading.version}: no Added, Changed, Fixed or Removed section`] : []),
    ...(items === 0 ? [`${heading.version}: a section without an item`] : []),
  ];
}

function anchorProblems(heading: Heading): string[] {
  if (heading.anchor === undefined) {
    return [`${heading.version}: no anchor before the heading`];
  }
  return heading.anchor === heading.version ? [] : [`${heading.version}: the anchor names ${heading.anchor}`];
}

function firstEntryProblems(versions: readonly string[], packageVersion: string): string[] {
  const first = versions[0];
  return first === undefined || first === packageVersion
    ? []
    : [`the first entry is ${first}, package.json says ${packageVersion}`];
}

function duplicateProblems(versions: readonly string[]): string[] {
  const counts = new Map<string, number>();
  for (const version of versions) {
    counts.set(version, (counts.get(version) ?? 0) + 1);
  }
  return [...counts].filter(([, count]) => count > 1).map(([version]) => `${version} is listed twice`);
}

function orderProblems(versions: readonly string[]): string[] {
  return versions.flatMap((version, index) => {
    const previous = versions[index - 1];
    return previous !== undefined && compare(version, previous) > 0 ? [`${previous} comes after ${version}`] : [];
  });
}

function compare(left: string, right: string): number {
  const leftParts = left.split('.').map(Number);
  const rightParts = right.split('.').map(Number);
  const difference = (index: number): number => (leftParts[index] ?? 0) - (rightParts[index] ?? 0);
  return difference(0) || difference(1) || difference(2);
}

function linksReleases(lines: readonly string[], headings: readonly Heading[]): boolean {
  const boundary = headings[0]?.line ?? lines.length;
  return lines.slice(0, boundary).some((line) => markdownTargets(line).some(isReleasesUrl));
}

function markdownTargets(line: string): string[] {
  return [...line.matchAll(MARKDOWN_TARGET)].map((match) => match[1] ?? '');
}

function isReleasesUrl(target: string): boolean {
  try {
    const url = new URL(target);
    return url.origin === RELEASES_ORIGIN && url.pathname === RELEASES_PATH;
  } catch {
    return false;
  }
}
