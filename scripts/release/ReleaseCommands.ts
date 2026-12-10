import { AssetCheck } from './AssetCheck.js';
import { CaskGuard } from './CaskGuard.js';
import { LatestMark } from './LatestMark.js';
import { PackageNames } from './PackageNames.js';
import { ReleaseNotes } from './ReleaseNotes.js';
import type { ReleaseGateway } from './ReleaseGateway.js';
import { ReleaseState } from './ReleaseState.js';
import { SemanticVersion } from './SemanticVersion.js';

export class ReleaseCommands {
  #gateway: ReleaseGateway;
  #clock: () => Date;
  #write: (line: string) => void;

  /**
   * The commands CI runs after a release is created, one method each.
   *
   * @param gateway Access to the releases and tags of the repository.
   * @param clock The current time.
   * @param write Where the output lines go.
   */
  constructor(gateway: ReleaseGateway, clock: () => Date, write: (line: string) => void) {
    this.#gateway = gateway;
    this.#clock = clock;
    this.#write = write;
  }

  /**
   * @param tag The release tag.
   * @param commit The commit being built.
   * @returns Exit code 0 after writing `run`, `dmg` and `deb` as `key=true|false` lines.
   */
  public state(tag: string, commit: string): number {
    const version = this.#versionOf(tag);
    const attached = this.#gateway.attachedAssets(tag);
    const latest = this.#latestVersion();
    const state = { tagCommit: this.#gateway.tagCommit(tag), attached, latest };
    const { dmg, deb } = PackageNames.of(version);
    this.#write(`run=${ReleaseState.shouldRun(state, version, commit)}`);
    this.#write(`dmg=${attached.includes(dmg)}`);
    this.#write(`deb=${attached.includes(deb)}`);
    return 0;
  }

  /**
   * @param tag The release tag.
   * @param repo The GitHub repository as `owner/name`.
   * @returns Exit code 0 after writing `edited` or `unchanged`.
   */
  public refreshNotes(tag: string, repo: string): number {
    const body = this.#gateway.body(tag);
    const refreshed = new ReleaseNotes().refresh(body, this.#versionOf(tag), repo, this.#gateway.attachedAssets(tag));
    if (refreshed === body) {
      this.#write('unchanged');
      return 0;
    }
    this.#gateway.editBody(tag, refreshed);
    this.#write('edited');
    return 0;
  }

  /**
   * @param tag The release tag.
   * @returns Exit code 0 after writing `mark` or `keep`; the release is marked only on `mark`.
   */
  public markLatest(tag: string): number {
    const decision = LatestMark.decide(this.#versionOf(tag), this.#gateway.attachedAssets(tag), this.#latestVersion());
    if (decision === 'mark') {
      this.#gateway.markLatest(tag);
    }
    this.#write(decision);
    return 0;
  }

  /**
   * @param version The version about to be written to the tap.
   * @param caskText The cask now in the tap, or null when there is none.
   * @returns Exit code 0 after writing `allow` or `refuse`.
   */
  public caskGuard(version: SemanticVersion, caskText: string | null): number {
    this.#write(CaskGuard.allows(version, caskText) ? 'allow' : 'refuse');
    return 0;
  }

  /**
   * @param tag One release to judge with no grace period, or null for every guarded release.
   * @returns Exit code 0 when every judged release has both packages, otherwise 1.
   */
  public assets(tag: string | null): number {
    const verdict = new AssetCheck().judge(this.#gateway.releases(tag), this.#clock(), tag);
    this.#write(verdict.message);
    return verdict.ok ? 0 : 1;
  }

  #versionOf(tag: string): SemanticVersion {
    const version = SemanticVersion.fromTag(tag);
    if (version === null) {
      throw new Error(`"${tag}" is not a release tag`);
    }
    return version;
  }

  #latestVersion(): SemanticVersion | null {
    const tag = this.#gateway.latestTag();
    return tag === null ? null : SemanticVersion.fromTag(tag);
  }
}
