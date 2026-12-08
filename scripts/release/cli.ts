import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { BranchPolicy } from './BranchPolicy.js';
import { ReleaseNotes } from './ReleaseNotes.js';
import { SemanticVersion } from './SemanticVersion.js';
import { VersionSources } from './VersionSources.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DEFAULT_REPO = 'valsar6/VivArcDi';
const TAG_PREFIX = 'v';
const USAGE =
  'Usage: release version | tag | notes --tag <tag> [--repo <owner/name>] | check --base <git ref> --branch <name>';

interface Options {
  base?: string;
  branch?: string;
  tag?: string;
  repo?: string;
}

function releasedVersion(tag: string): SemanticVersion | null {
  if (!tag.startsWith(TAG_PREFIX)) {
    return null;
  }
  try {
    return SemanticVersion.parse(tag.slice(TAG_PREFIX.length));
  } catch {
    return null;
  }
}

class ReleaseCli {
  #root: string;

  /**
   * Command line used by CI: `version` prints the project version, `tag` prints its git tag,
   * `notes --tag <tag> [--repo <owner/name>]` prints the release notes block,
   * `check --base <git ref> --branch <name>` enforces the branch and version policy.
   *
   * @param root Repository root.
   */
  constructor(root: string) {
    this.#root = root;
  }

  /**
   * @param argv Arguments after the script name.
   * @returns The process exit code.
   */
  public run(argv: string[]): number {
    const { positionals, values } = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        base: { type: 'string' },
        branch: { type: 'string' },
        tag: { type: 'string' },
        repo: { type: 'string' },
      },
    });
    return this.#dispatch(positionals[0], values);
  }

  #dispatch(command: string | undefined, options: Options): number {
    if (command === 'version') {
      return this.#printVersion(false);
    }
    if (command === 'tag') {
      return this.#printVersion(true);
    }
    if (command === 'notes') {
      return this.#printNotes(options);
    }
    if (command === 'check') {
      return this.#check(options);
    }
    console.error(USAGE);
    return 2;
  }

  #printVersion(asTag: boolean): number {
    const version = VersionSources.fromDisk(this.#root).version();
    console.log(asTag ? version.tag : version.toString());
    return 0;
  }

  #printNotes(options: Options): number {
    const released = options.tag === undefined ? null : releasedVersion(options.tag);
    if (released === null) {
      console.error(USAGE);
      return 2;
    }
    process.stdout.write(new ReleaseNotes().compose(released, options.repo ?? DEFAULT_REPO));
    return 0;
  }

  #check(options: Options): number {
    if (options.base === undefined || options.branch === undefined) {
      console.error(USAGE);
      return 2;
    }
    const version = VersionSources.fromDisk(this.#root).version();
    const base = new VersionSources((path) => this.#readAt(options.base ?? '', path)).version();
    const verdict = new BranchPolicy().judge(options.branch, base, version);
    console.log(verdict.message);
    return verdict.ok ? 0 : 1;
  }

  #readAt(ref: string, path: string): string {
    return execFileSync('git', ['show', `${ref}:${path}`], { cwd: this.#root, encoding: 'utf8' });
  }
}

try {
  process.exitCode = new ReleaseCli(ROOT).run(process.argv.slice(2));
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
