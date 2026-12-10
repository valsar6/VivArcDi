import type { SemanticVersion } from './SemanticVersion.js';

export interface PackageFiles {
  dmg: string;
  deb: string;
}

export class PackageNames {
  /**
   * @param version The released version.
   * @returns The names of the macOS and Debian packages of that version.
   */
  public static of(version: SemanticVersion): PackageFiles {
    const text = version.toString();
    return { dmg: `VivArcDi-${text}.dmg`, deb: `vivarcdi_${text}_all.deb` };
  }

  /**
   * @param version The released version.
   * @param attached Names of the files attached to the release.
   * @returns The package names not attached, the macOS one first.
   */
  public static missing(version: SemanticVersion, attached: readonly string[]): string[] {
    const { dmg, deb } = PackageNames.of(version);
    return [dmg, deb].filter((name) => !attached.includes(name));
  }
}
