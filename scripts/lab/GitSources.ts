import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ScenarioCatalog } from '../live/scenarios/ScenarioCatalog.js';
import { AptIndex } from '../watch/AptIndex.js';
import type { PackageEntry } from '../watch/AptIndex.js';
import type { Channel } from '../watch/IssueText.js';
import type { LabSources } from './LabPlanner.js';
import type { ScenarioSource } from './TouchedSpecs.js';

const MAIN = 'refs/remotes/origin/main';
const SCENARIOS = join('tests', 'live', 'scenarios');
const SCENARIO_SUFFIX = '.live.ts';
const SOURCE_SUFFIX = '.ts';

export class GitSources implements LabSources {
  #root: string;
  #workDir: string;

  /**
   * The only class of the lab tooling that runs `git`; it also reads the apt index of Vivaldi.
   *
   * @param root The checkout of the repository, fetched with every branch and tag.
   * @param workDir Where the commits under test are checked out, usually `build/lab`.
   */
  constructor(root: string, workDir: string) {
    this.#root = root;
    this.#workDir = workDir;
  }

  public resolve(ref: string): string | null {
    for (const name of [`refs/remotes/origin/${ref}`, `refs/tags/${ref}`, ref]) {
      const sha = this.#tryGit(['rev-parse', '--verify', '--quiet', `${name}^{commit}`]);
      if (sha !== null) {
        return sha;
      }
    }
    return null;
  }

  public mainCommit(): string {
    return this.#git(['rev-parse', MAIN]);
  }

  public changedFiles(head: string): string[] {
    const base = this.#git(['merge-base', MAIN, head]);
    return this.#git(['diff', '--name-only', base, head]).split('\n').filter((line) => line !== '');
  }

  public async scenarios(commit: string): Promise<ScenarioSource[]> {
    const folder = this.#checkout(commit);
    const files = await ScenarioCatalog.loadFiles(folder);
    return Promise.all(files.map(async ({ file, scenario }) => ({
      file, name: scenario.name, spec: scenario.spec, text: await readFile(join(folder, file), 'utf8'),
    })));
  }

  public async helpers(commit: string): Promise<Map<string, string>> {
    const folder = this.#checkout(commit);
    const names = (await readdir(folder)).filter((file) => file.endsWith(SOURCE_SUFFIX) && !file.endsWith(SCENARIO_SUFFIX)).sort();
    const texts = await Promise.all(names.map(async (name) => [name, await readFile(join(folder, name), 'utf8')] as const));
    return new Map(texts);
  }

  public async vivaldi(channel: Channel, version: string | null): Promise<PackageEntry> {
    const index = await AptIndex.download();
    const name = `vivaldi-${channel}`;
    return version === null ? index.newest(name) : index.exact(name, version);
  }

  #checkout(commit: string): string {
    const tree = join(this.#workDir, commit);
    if (!existsSync(tree)) {
      this.#git(['worktree', 'add', '--detach', tree, commit]);
    }
    return join(tree, SCENARIOS);
  }

  #git(args: string[]): string {
    return execFileSync('git', args, { cwd: this.#root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim();
  }

  #tryGit(args: string[]): string | null {
    try {
      return this.#git(args);
    } catch {
      return null;
    }
  }
}
