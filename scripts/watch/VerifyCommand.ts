import { join } from 'node:path';
import { AptVivaldiIndex } from './AptVivaldiIndex.js';
import type { CommandRunner } from './CommandRunner.js';
import { GhApi } from './GhApi.js';
import { GhVerification } from './GhVerification.js';
import { GhVerificationLab } from './GhVerificationLab.js';
import { LockDirectory } from './LockDirectory.js';
import { TriageCommand } from './TriageCommand.js';
import { DEFAULT_LIMIT } from './Verification.js';
import { Verifier } from './Verifier.js';

const FOLDER = 'vivarcdi-watch-verify';
const OWNER = 'verification';
const USAGE_ERROR = 2;
const USAGE = 'Usage: watch verify [--issue <n>] [--limit <n>] [--dry-run]';

export interface CommandContext {
  run: CommandRunner;
  log: (line: string) => void;
  env: NodeJS.ProcessEnv;
  home: string;
}

export class VerifyCommand {
  /**
   * Runs one verification under the lock of its cache.
   *
   * @param args The arguments after `verify`.
   * @param context The command runner, the output, the environment and the home directory.
   * @returns The exit code: 0, 1 when an issue failed, 2 on a usage error.
   * @throws {Error} When another verification runs or the issues cannot be read.
   */
  public static async run(args: string[], { run, log, env, home }: CommandContext): Promise<number> {
    const options = TriageCommand.options(args, DEFAULT_LIMIT);
    if (options === null) {
      console.error(USAGE);
      return USAGE_ERROR;
    }
    const cacheDir = join(env['XDG_CACHE_HOME'] || join(home, '.cache'), FOLDER);
    const api = new GhApi(run, GhApi.repositoryOf(env));
    const parts = { github: new GhVerification(api), lab: new GhVerificationLab(api, run, cacheDir), index: new AptVivaldiIndex() };
    return LockDirectory.hold(cacheDir, OWNER, async () => Verifier.exitCode(await new Verifier(parts, log).run(options)));
  }
}
