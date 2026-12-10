import { LatestMark } from './LatestMark.js';
import { PackageNames } from './PackageNames.js';
import type { SemanticVersion } from './SemanticVersion.js';

export interface ReleaseState {
  tagCommit: string | null;
  attached: readonly string[];
  latest: SemanticVersion | null;
}

export const ReleaseState = {
  /**
   * @param state The tag, the attached files and the latest version as they are on GitHub.
   * @param version The version of the commit being built.
   * @param commit The commit being built.
   * @returns Whether the jobs after `release` have work: the tag is on this commit and a
   *   package or the latest mark is missing.
   */
  shouldRun(state: ReleaseState, version: SemanticVersion, commit: string): boolean {
    if (state.tagCommit !== commit) {
      return false;
    }
    return (
      PackageNames.missing(version, state.attached).length > 0 ||
      LatestMark.decide(version, state.attached, state.latest) === 'mark'
    );
  },
};
