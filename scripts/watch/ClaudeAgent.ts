import type { TriageRequest } from './TriageTypes.js';

const ALLOWED_TOOLS = ['Read', 'Grep', 'Glob', 'Bash(gh issue view:*)', 'Bash(gh issue list:*)', 'Bash(gh run view:*)'];

export class ClaudeAgent {
  /**
   * @param request What the agent reads.
   * @returns The arguments of one read-only headless pass.
   */
  public static args(request: TriageRequest): string[] {
    const folders = [request.artifactDir, request.commit.dir, request.mainDir];
    return ['-p', '--permission-mode', 'dontAsk', '--allowedTools', ...ALLOWED_TOOLS, '--add-dir', ...folders];
  }
}
