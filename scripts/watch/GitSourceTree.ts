import { mkdir, rm } from 'node:fs/promises';
import { runCommand } from './CommandRunner.js';
import type { CommandRunner } from './CommandRunner.js';
import type { SourceTree } from './TriageTypes.js';

const COMMIT = /^[0-9a-f]{40}$/;
const MAIN_REF = 'origin/main';

export class GitSourceTree implements SourceTree {
  #run: CommandRunner;
  #repository: string;

  /**
   * @param run Runs `git` and `tar`; a fake in tests.
   * @param repository The checkout whose objects are archived.
   */
  constructor(run: CommandRunner = runCommand, repository: string = process.cwd()) {
    this.#run = run;
    this.#repository = repository;
  }

  /**
   * Puts the files of a commit in a folder, leaving branches, worktrees and the index alone.
   *
   * @param ref A commit hash or `origin/main`.
   * @param into The folder, emptied first.
   */
  public async extract(ref: string, into: string): Promise<void> {
    if (COMMIT.test(ref) || ref === MAIN_REF) {
      await this.#command('git', ['fetch', '--quiet', 'origin', ref === MAIN_REF ? 'main' : ref]);
    }
    await rm(into, { recursive: true, force: true });
    await mkdir(into, { recursive: true });
    const archive = `${into}.tar`;
    try {
      await this.#command('git', ['archive', '--format=tar', `--output=${archive}`, ref]);
      await this.#command('tar', ['-x', '-f', archive, '-C', into]);
    } finally {
      await rm(archive, { force: true });
    }
  }

  async #command(command: string, args: string[]): Promise<void> {
    await this.#run(command, args, { cwd: this.#repository });
  }
}
