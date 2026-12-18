export type RestartStage = 'quit' | 'launch' | 'attach' | 'inject' | 'active' | 'pin';

/**
 * Words the exit of the lab browser for the report.
 *
 * @param code The exit code, null when a signal ended the process.
 * @param signal The signal that ended it, if any.
 * @returns The reason handed to the connection.
 */
export function explainExit(code: number | null, signal: NodeJS.Signals | null): string {
  return `the lab browser exited (code ${code ?? 'null'}, signal ${signal ?? 'none'})`;
}

export class RestartError extends Error {
  public readonly stage: RestartStage;
  public readonly platform: NodeJS.Platform;

  /**
   * A restart that stopped at one of its stages.
   *
   * @param stage The stage that failed.
   * @param cause What failed.
    * @param platform The platform of the lab, for the reader of the report.
   * @param diagnostics What the new window showed before the stage failed, appended to the message.
   */
  constructor(stage: RestartStage, cause: unknown, platform: NodeJS.Platform, diagnostics = '') {
    super(`restart failed at ${stage} on ${platform}: ${cause instanceof Error ? cause.message : String(cause)}${diagnostics}`, { cause });
    this.name = 'RestartError';
    this.stage = stage;
    this.platform = platform;
  }
}
