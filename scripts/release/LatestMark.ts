import { PackageNames } from './PackageNames.js';
import type { SemanticVersion } from './SemanticVersion.js';

export type MarkDecision = 'mark' | 'keep';

export class LatestMark {
  /**
   * @param version The version of the release.
   * @param attached Names of the files attached to the release.
   * @param latest The version now marked as the latest release, or null when there is none.
   * @returns `mark` only when the release has both packages and is newer than the latest one.
   */
  public static decide(version: SemanticVersion, attached: readonly string[], latest: SemanticVersion | null): MarkDecision {
    if (PackageNames.missing(version, attached).length > 0) {
      return 'keep';
    }
    return latest === null || version.isNewerThan(latest) ? 'mark' : 'keep';
  }
}
