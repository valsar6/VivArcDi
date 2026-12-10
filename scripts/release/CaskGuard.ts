import { SemanticVersion } from './SemanticVersion.js';

const VERSION_LINE = /^\s*version\s+"(\d+\.\d+\.\d+)"/m;

export const CaskGuard = {
  /**
   * @param caskText The content of `Casks/vivarcdi.rb`.
   * @returns The version of the first `version "x.y.z"` line, or null when there is none.
   */
  versionOf(caskText: string): SemanticVersion | null {
    const match = VERSION_LINE.exec(caskText);
    return match?.[1] === undefined ? null : SemanticVersion.parse(match[1]);
  },

  /**
   * @param candidate The version about to be written to the tap.
   * @param caskText The cask now in the tap, or null when there is none.
   * @returns Whether the cask may be written: no readable cask, or one that is not newer.
   */
  allows(candidate: SemanticVersion, caskText: string | null): boolean {
    const current = caskText === null ? null : CaskGuard.versionOf(caskText);
    return current === null || !current.isNewerThan(candidate);
  },
};
