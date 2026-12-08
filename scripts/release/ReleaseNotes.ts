import type { SemanticVersion } from './SemanticVersion.js';

const BETA_LINE = 'VivArcDi is in beta: behavior and interface can still change.';
const CHANGELOG_URL = 'https://github.com';
const CHANGELOG_PATH = 'blob/main/CHANGELOG.md';
const BETA_HEADING = '## Beta';
const CHANGED_HEADING = '## What changed';

export class ReleaseNotes {
  /**
   * @param version The released version.
   * @param repo The GitHub repository as `owner/name`.
   * @returns The markdown block to put before the generated notes.
   */
  public compose(version: SemanticVersion, repo: string): string {
    const changelogUrl = `${CHANGELOG_URL}/${repo}/${CHANGELOG_PATH}#${version.toString()}`;
    const changed = `What changed in ${version.toString()}: [changelog entry ${version.toString()}](${changelogUrl}).`;
    if (version.major === 0) {
      return `${BETA_HEADING}\n${BETA_LINE} ${changed}\n\n`;
    }
    return `${CHANGED_HEADING}\n${changed}\n\n`;
  }
}
