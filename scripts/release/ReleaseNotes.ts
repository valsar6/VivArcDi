import { PackageNames } from './PackageNames.js';
import type { SemanticVersion } from './SemanticVersion.js';

const BETA_LINE = 'VivArcDi is in beta: behavior and interface can still change.';
const GITHUB_URL = 'https://github.com';
const CHANGELOG_PATH = 'blob/main/CHANGELOG.md';
const BETA_HEADING = '## Beta';
const CHANGED_HEADING = '## What changed';
const DOWNLOAD_HEADING = '## Download';

export class ReleaseNotes {
  /**
   * @param version The released version.
   * @param repo The GitHub repository as `owner/name`.
   * @returns The markdown block to put before the generated notes.
   */
  public compose(version: SemanticVersion, repo: string): string {
    const changelogUrl = `${GITHUB_URL}/${repo}/${CHANGELOG_PATH}#${version.toString()}`;
    const changed = `What changed in ${version.toString()}: [changelog entry ${version.toString()}](${changelogUrl}).`;
    if (version.major === 0) {
      return `${BETA_HEADING}\n${BETA_LINE} ${changed}\n\n`;
    }
    return `${CHANGED_HEADING}\n${changed}\n\n`;
  }

  /**
   * @param body The current release notes.
   * @param version The released version.
   * @param repo The GitHub repository as `owner/name`.
   * @param attached Names of the files attached to the release.
   * @returns The notes the release should carry: the header when missing and a Download
   *   section that lists the attached packages only; equal to `body` when nothing changes.
   */
  public refresh(body: string, version: SemanticVersion, repo: string, attached: readonly string[]): string {
    const withHeader = body.includes(`CHANGELOG.md#${version.toString()}`)
      ? body
      : this.compose(version, repo) + body;
    const text = this.#withoutDownload(withHeader).trimEnd();
    const lines = this.#downloadLines(version, repo, attached);
    if (lines.length === 0) {
      return `${text}\n`;
    }
    return `${text}\n\n${DOWNLOAD_HEADING}\n\n${lines.join('\n')}\n`;
  }

  #withoutDownload(text: string): string {
    const kept: string[] = [];
    let skipping = false;
    for (const line of text.split('\n')) {
      if (line === DOWNLOAD_HEADING) {
        skipping = true;
      } else if (skipping && line.startsWith('## ')) {
        skipping = false;
      }
      if (!skipping) {
        kept.push(line);
      }
    }
    return kept.join('\n');
  }

  #downloadLines(version: SemanticVersion, repo: string, attached: readonly string[]): string[] {
    const { dmg, deb } = PackageNames.of(version);
    const base = `${GITHUB_URL}/${repo}/releases/download/${version.tag}`;
    const lines: string[] = [];
    if (attached.includes(dmg)) {
      lines.push(`- [VivArcDi for macOS (${dmg})](${base}/${dmg})`);
    }
    if (attached.includes(deb)) {
      lines.push(`- [VivArcDi for Debian and Ubuntu (${deb})](${base}/${deb})`);
    }
    return lines;
  }
}
