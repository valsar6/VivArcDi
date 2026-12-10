import { execFileSync } from 'node:child_process';
import { FIRST_GUARDED_VERSION } from './AssetCheck.js';
import type { ReleaseSummary } from './AssetCheck.js';
import { SemanticVersion } from './SemanticVersion.js';

const LIST_LIMIT = '200';
const SHA_PATTERN = /^([0-9a-f]+)\t(\S+)$/;

interface ListedRelease {
  tagName: string;
  publishedAt: string;
  isDraft: boolean;
}

export interface ReleaseGateway {
  tagCommit(tag: string): string | null;
  attachedAssets(tag: string): string[];
  latestTag(): string | null;
  releases(tag: string | null): ReleaseSummary[];
  body(tag: string): string;
  editBody(tag: string, body: string): void;
  markLatest(tag: string): void;
}

/**
 * @param output The output of `git ls-remote` for a tag and its peeled form.
 * @returns The commit the tag points at, preferring the peeled line, or null when the tag is absent.
 */
export function parseTagCommit(output: string): string | null {
  const entries = output
    .split('\n')
    .map((line) => SHA_PATTERN.exec(line))
    .filter((match): match is RegExpExecArray => match !== null);
  const peeled = entries.find((match) => match[2]?.endsWith('^{}'));
  return (peeled ?? entries[0])?.[1] ?? null;
}

export class GhReleaseGateway implements ReleaseGateway {
  #repo: string;
  #cwd: string;

  /**
   * The only class of the release tooling that runs `gh` and `git`.
   *
   * @param repo The GitHub repository as `owner/name`.
   * @param cwd The repository checkout, used for `git ls-remote`.
   */
  constructor(repo: string, cwd: string) {
    this.#repo = repo;
    this.#cwd = cwd;
  }

  public tagCommit(tag: string): string | null {
    const output = this.#run('git', ['ls-remote', 'origin', `refs/tags/${tag}`, `refs/tags/${tag}^{}`]);
    return parseTagCommit(output);
  }

  public attachedAssets(tag: string): string[] {
    const jq = '.assets[] | select(.state=="uploaded") | .name';
    return this.#lines(this.#gh(['release', 'view', tag, '--json', 'assets', '--jq', jq]));
  }

  public latestTag(): string | null {
    try {
      const tag = this.#gh(['api', `repos/${this.#repo}/releases/latest`, '--jq', '.tag_name']).trim();
      return tag === '' ? null : tag;
    } catch (error) {
      if (String(error).includes('404')) {
        return null;
      }
      throw error;
    }
  }

  public releases(tag: string | null): ReleaseSummary[] {
    return tag === null ? this.#allReleases() : this.#oneRelease(tag);
  }

  public body(tag: string): string {
    const view = JSON.parse(this.#gh(['release', 'view', tag, '--json', 'body'])) as { body: string };
    return view.body.replace(/\r\n/g, '\n');
  }

  public editBody(tag: string, body: string): void {
    this.#run('gh', ['release', 'edit', tag, '--repo', this.#repo, '--notes-file', '-'], body);
  }

  public markLatest(tag: string): void {
    this.#gh(['release', 'edit', tag, '--latest']);
  }

  #allReleases(): ReleaseSummary[] {
    const first = SemanticVersion.parse(FIRST_GUARDED_VERSION);
    const listed = JSON.parse(
      this.#gh(['release', 'list', '--limit', LIST_LIMIT, '--json', 'tagName,publishedAt,isDraft']),
    ) as ListedRelease[];
    return listed.map((release) => ({
      tag: release.tagName,
      publishedAt: new Date(release.publishedAt),
      draft: release.isDraft,
      assets: this.#isGuarded(release, first) ? this.attachedAssets(release.tagName) : [],
    }));
  }

  #oneRelease(tag: string): ReleaseSummary[] {
    let listed: ListedRelease;
    try {
      listed = JSON.parse(this.#gh(['release', 'view', tag, '--json', 'tagName,publishedAt,isDraft'])) as ListedRelease;
    } catch (error) {
      if (String(error).includes('release not found')) {
        return [];
      }
      throw error;
    }
    const draft = listed.isDraft;
    return [{ tag: listed.tagName, publishedAt: new Date(listed.publishedAt), draft, assets: this.attachedAssets(tag) }];
  }

  #isGuarded(release: ListedRelease, first: SemanticVersion): boolean {
    const version = SemanticVersion.fromTag(release.tagName);
    return !release.isDraft && version !== null && !first.isNewerThan(version);
  }

  #gh(args: string[]): string {
    const withRepo = args[0] === 'api' ? args : [...args, '--repo', this.#repo];
    return this.#run('gh', withRepo);
  }

  #lines(text: string): string[] {
    return text.split('\n').filter((line) => line !== '');
  }

  #run(command: string, args: string[], input?: string): string {
    return execFileSync(command, args, { cwd: this.#cwd, encoding: 'utf8', input, stdio: ['pipe', 'pipe', 'pipe'] });
  }
}
