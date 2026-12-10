import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { BranchPolicy } from './BranchPolicy.js';
import { ReleaseCommands } from './ReleaseCommands.js';
import { GhReleaseGateway } from './ReleaseGateway.js';
import { ReleaseNotes } from './ReleaseNotes.js';
import { SemanticVersion } from './SemanticVersion.js';
import { VersionSources } from './VersionSources.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DEFAULT_REPO = 'valsar6/VivArcDi';
const USAGE = [
  'Usage: release version | tag | notes --tag <tag> [--repo <owner/name>] | check --base <git ref> --branch <name>',
  'state --tag <tag> --commit <sha> | refresh-notes --tag <tag> [--repo <owner/name>] | mark-latest --tag <tag>',
  'cask-guard --version <version> --cask <path> | assets [--tag <tag>] [--repo <owner/name>]',
].join(' | ');

interface Options {
  base?: string;
  branch?: string;
  tag?: string;
  repo?: string;
  commit?: string;
  version?: string;
  cask?: string;
}

type Handler = (options: Options) => number;

class ReleaseCli {
  #root: string;

  /**
   * Command line used by CI: `version` prints the project version, `tag` prints its git tag,
   * `notes --tag <tag> [--repo <owner/name>]` prints the release notes block,
   * `check --base <git ref> --branch <name>` enforces the branch and version policy, and
   * `state`, `refresh-notes`, `mark-latest`, `cask-guard` and `assets` run the release commands.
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
        commit: { type: 'string' },
        version: { type: 'string' },
        cask: { type: 'string' },
      },
    });
    return this.#dispatch(positionals[0], values);
  }

  #dispatch(command: string | undefined, options: Options): number {
    const handlers: Record<string, Handler> = {
      version: () => this.#printVersion(false),
      tag: () => this.#printVersion(true),
      notes: (o) => this.#printNotes(o),
      check: (o) => this.#check(o),
      state: (o) => this.#withTag(o, (tag) => o.commit === undefined ? null : this.#commands(o).state(tag, o.commit)),
      'refresh-notes': (o) => this.#withTag(o, (tag) => this.#commands(o).refreshNotes(tag, o.repo ?? DEFAULT_REPO)),
      'mark-latest': (o) => this.#withTag(o, (tag) => this.#commands(o).markLatest(tag)),
      'cask-guard': (o) => this.#caskGuard(o),
      assets: (o) => this.#commands(o).assets(o.tag ?? null),
    };
    const handler = command === undefined ? undefined : handlers[command];
    return handler === undefined ? this.#usage() : handler(options);
  }

  #usage(): number {
    console.error(USAGE);
    return 2;
  }

  #commands(options: Options): ReleaseCommands {
    const repo = options.repo ?? process.env['GH_REPO'] ?? DEFAULT_REPO;
    return new ReleaseCommands(new GhReleaseGateway(repo, this.#root), () => new Date(), (line) => console.log(line));
  }

  #withTag(options: Options, run: (tag: string) => number | null): number {
    const valid = options.tag !== undefined && SemanticVersion.fromTag(options.tag) !== null;
    const code = valid && options.tag !== undefined ? run(options.tag) : null;
    return code ?? this.#usage();
  }

  #caskGuard(options: Options): number {
    const version = options.version === undefined ? null : SemanticVersion.fromTag(`v${options.version}`);
    if (version === null || options.cask === undefined) {
      return this.#usage();
    }
    const text = existsSync(options.cask) ? readFileSync(options.cask, 'utf8') : null;
    return this.#commands(options).caskGuard(version, text);
  }

  #printVersion(asTag: boolean): number {
    const version = VersionSources.fromDisk(this.#root).version();
    console.log(asTag ? version.tag : version.toString());
    return 0;
  }

  #printNotes(options: Options): number {
    const released = options.tag === undefined ? null : SemanticVersion.fromTag(options.tag);
    if (released === null) {
      return this.#usage();
    }
    process.stdout.write(new ReleaseNotes().compose(released, options.repo ?? DEFAULT_REPO));
    return 0;
  }

  #check(options: Options): number {
    if (options.base === undefined || options.branch === undefined) {
      return this.#usage();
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
