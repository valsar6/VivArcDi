import { parseArgs } from 'node:util';
import { ClaudeAgent, DEFAULT_BUDGET_USD } from './ClaudeAgent.js';
import type { CommandRunner } from './CommandRunner.js';
import { GhTriageGateway } from './GhTriageGateway.js';
import { GitSourceTree } from './GitSourceTree.js';
import { Triage } from './Triage.js';
import type { TriageItem, TriageOptions, TriageParts } from './Triage.js';
import { TriageCache } from './TriageCache.js';
import { TriageLock } from './TriageLock.js';

const DEFAULT_LIMIT = 3;
const USAGE_ERROR = 2;
const USAGE = 'Usage: watch triage [--issue <n>] [--limit <n>] [--dry-run]; TRIAGE_BUDGET_USD is a positive number';

export interface CommandContext {
  run: CommandRunner;
  log: (line: string) => void;
  env: NodeJS.ProcessEnv;
  home: string;
  root: string;
}

export class TriageCommand {
  /**
   * @param args The arguments after `triage`.
   * @param defaultLimit The limit without `--limit`.
   * @returns The options of the run, or null on a usage error.
   */
  public static options(args: string[], defaultLimit = DEFAULT_LIMIT): TriageOptions | null {
    try {
      const { values } = parseArgs({
        args,
        options: { issue: { type: 'string' }, limit: { type: 'string' }, 'dry-run': { type: 'boolean', default: false } },
      });
      const limit = values.limit === undefined ? defaultLimit : Number(values.limit);
      const issue = values.issue === undefined ? undefined : Number(values.issue);
      const valid = [limit, issue ?? 1].every((number) => Number.isInteger(number) && number > 0);
      const options = { limit, dryRun: values['dry-run'] };
      return valid ? { ...options, ...(issue === undefined ? {} : { issue }) } : null;
    } catch {
      return null;
    }
  }

  /**
   * Runs one triage under the lock of the cache.
   *
   * @param args The arguments after `triage`.
   * @param context The command runner, the output, the environment and the checkout.
   * @returns The exit code: 0, 1 when an issue failed, 2 on a usage error.
   * @throws {Error} When another triage runs or the issues cannot be read.
   */
  public static async run(args: string[], context: CommandContext): Promise<number> {
    const options = TriageCommand.options(args);
    const budget = Number(context.env['TRIAGE_BUDGET_USD'] ?? DEFAULT_BUDGET_USD);
    if (options === null || !(budget > 0)) {
      console.error(USAGE);
      return USAGE_ERROR;
    }
    const cacheDir = TriageCache.directory(context.env, context.home);
    return TriageLock.hold(cacheDir, async () => {
      await TriageCache.clean(cacheDir);
      const triage = new Triage(TriageCommand.#parts(context, cacheDir, budget), context.log);
      return TriageCommand.#exitCode(await triage.run(options));
    });
  }

  static #parts({ run, home, root }: CommandContext, cacheDir: string, budget: number): TriageParts {
    const gateway = new GhTriageGateway(run, root);
    return {
      issues: gateway,
      artifacts: gateway,
      tree: new GitSourceTree(run, root),
      agent: new ClaudeAgent(run, budget),
      cacheDir,
      privatePaths: [
        [root, '<repo>'],
        [cacheDir, '<artifact>'],
        [home, '<repo>'],
      ],
    };
  }

  static #exitCode(items: TriageItem[]): number {
    return items.some((item) => item.status === 'failed') ? 1 : 0;
  }
}
