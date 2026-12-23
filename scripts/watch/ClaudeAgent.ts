import { runCommand } from './CommandRunner.js';
import type { CommandRunner } from './CommandRunner.js';
import { TriagePrompt } from './TriagePrompt.js';
import type { TriageAgent, TriageRequest } from './TriageTypes.js';

const MODEL = 'sonnet';
const TOOLS = ['Read', 'Grep', 'Glob'];

export const DEFAULT_BUDGET_USD = 1;

export class ClaudeAgent implements TriageAgent {
  #run: CommandRunner;
  #budgetUsd: number;

  /**
   * @param run Runs `claude`; a fake in tests.
   * @param budgetUsd The most one pass may spend.
   */
  constructor(run: CommandRunner = runCommand, budgetUsd: number = DEFAULT_BUDGET_USD) {
    this.#run = run;
    this.#budgetUsd = budgetUsd;
  }

  /**
   * @param request What the agent reads.
   * @param budgetUsd The most the pass may spend.
   * @returns The arguments of one read-only headless pass; the prompt goes on standard input.
   */
  public static args(request: TriageRequest, budgetUsd: number = DEFAULT_BUDGET_USD): string[] {
    return [
      '-p',
      '--model',
      MODEL,
      '--restricted',
      '--safe-mode',
      '--permission-mode',
      'dontAsk',
      '--strict-mcp-config',
      '--tools',
      ...TOOLS,
      '--add-dir',
      request.artifactDir,
      request.commit.dir,
      request.mainDir,
      '--max-budget-usd',
      String(budgetUsd),
    ];
  }

  public async run(request: TriageRequest, signal: AbortSignal): Promise<string> {
    const args = ClaudeAgent.args(request, this.#budgetUsd);
    const options = { cwd: request.commit.dir, input: TriagePrompt.build(request), signal };
    const reply = await this.#run('claude', args, options);
    if (reply.trim() === '') {
      throw new Error('empty reply');
    }
    return reply;
  }
}
