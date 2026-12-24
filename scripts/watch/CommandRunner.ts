import { execFile } from 'node:child_process';

const MAX_OUTPUT_BYTES = 20_000_000;

export interface CommandOptions {
  cwd?: string;
  input?: string;
  signal?: AbortSignal;
}

export type CommandRunner = (command: string, args: string[], options?: CommandOptions) => Promise<string>;

/**
 * Runs a program with an argument list, never through a shell.
 *
 * @param command The program.
 * @param args Its arguments.
 * @param options Working folder, standard input and a signal that kills it.
 * @returns What it wrote to standard output.
 * @throws {Error} When it cannot start, exits non-zero or is aborted.
 */
export const runCommand: CommandRunner = (command, args, { input = '', ...options } = {}) =>
  new Promise((resolve, reject) => {
    const child = execFile(command, args, { ...options, maxBuffer: MAX_OUTPUT_BYTES }, (error, stdout) => {
      if (error) {
        reject(new Error(error.message, { cause: error }));
      } else {
        resolve(stdout);
      }
    });
    child.stdin?.end(input);
  });
