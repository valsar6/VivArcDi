import { PackageNames } from './PackageNames.js';
import { SemanticVersion } from './SemanticVersion.js';

const TAG_PATTERN = /^v(\d+\.\d+\.\d+)$/;
const MS_PER_SECOND = 1000;
const SECONDS_PER_HOUR = 3600;
const GRACE_MS = SECONDS_PER_HOUR * MS_PER_SECOND;

export const FIRST_GUARDED_VERSION = '0.92.0';

export interface ReleaseSummary {
  tag: string;
  publishedAt: Date;
  draft: boolean;
  assets: readonly string[];
}

export interface Verdict {
  ok: boolean;
  message: string;
}

interface Missing {
  tag: string;
  names: string[];
}

export class AssetCheck {
  /**
   * @param releases The releases of the repository with the names of their attached files.
   * @param now The current time.
   * @param tag The one tag to judge with no grace period, or null to judge every guarded release
   *   published more than one hour ago.
   * @returns Whether every judged release carries both packages, with a message that names
   *   each release and its missing files.
   */
  public judge(releases: readonly ReleaseSummary[], now: Date, tag: string | null): Verdict {
    if (tag !== null && !releases.some((release) => release.tag === tag && !release.draft)) {
      return { ok: false, message: `${tag} is not a release.` };
    }
    const considered = releases.filter((release) => this.#considers(release, now, tag));
    if (considered.length === 0) {
      return { ok: true, message: 'No release to check.' };
    }
    const problems = considered.map((release) => this.#missingOf(release)).filter((entry) => entry.names.length > 0);
    if (problems.length === 0) {
      return { ok: true, message: `${considered.length} releases carry both packages.` };
    }
    const lines = problems.map((entry) => `${entry.tag} misses ${entry.names.join(', ')}`);
    return { ok: false, message: `${lines.join('\n')}\n${problems.length} releases miss packages.` };
  }

  #considers(release: ReleaseSummary, now: Date, tag: string | null): boolean {
    const version = this.#versionOf(release.tag);
    const guarded = version !== null && !SemanticVersion.parse(FIRST_GUARDED_VERSION).isNewerThan(version);
    return !release.draft && guarded && this.#inScope(release, now, tag);
  }

  #inScope(release: ReleaseSummary, now: Date, tag: string | null): boolean {
    if (tag !== null) {
      return release.tag === tag;
    }
    return now.getTime() - release.publishedAt.getTime() > GRACE_MS;
  }

  #missingOf(release: ReleaseSummary): Missing {
    const version = this.#versionOf(release.tag);
    return { tag: release.tag, names: version === null ? [] : PackageNames.missing(version, release.assets) };
  }

  #versionOf(tag: string): SemanticVersion | null {
    const match = TAG_PATTERN.exec(tag);
    return match?.[1] === undefined ? null : SemanticVersion.parse(match[1]);
  }
}
