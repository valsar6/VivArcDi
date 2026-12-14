import { execFile, spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import { rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { promisify } from 'node:util';

export interface HarnessCommand {
  command: string;
  args: string[];
  cwd: string;
  reportDir: string;
  graceMs?: number;
}

export interface HarnessStart {
  command: string;
  args: string[];
}

export type ProcessRunner = (command: string, args: string[]) => Promise<void>;

const DEFAULT_GRACE_MS = 10_000;
const POLL_MS = 100;
const FORWARDED_SIGNALS = ['SIGINT', 'SIGTERM'] as const;

const runCommand: ProcessRunner = async (command, args) => {
  await promisify(execFile)(command, args);
};

/**
 * Resolves how a harness starts a command on a platform.
 *
 * @param command The command to start.
 * @param args Arguments of the command.
 * @param execPath Path of the Node executable that runs the harness; npm ships with it on Windows.
 * @param platform The platform to start on, `process.platform` by default.
 * @returns Node and the bundled npm CLI for `npm` on Windows, else the command and its arguments.
 */
export function harnessStart(
  command: string,
  args: string[],
  execPath: string,
  platform: NodeJS.Platform = process.platform,
): HarnessStart {
  if (platform === 'win32' && command === 'npm') {
    const npmCli = join(dirname(execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js');
    return { command: execPath, args: [npmCli, ...args] };
  }
  return { command, args };
}

export class LiveHarness {
  #command: HarnessCommand;
  #platform: NodeJS.Platform;
  #run: ProcessRunner;

  /**
   * Runs the live harness in its own process group, so that all of it can be stopped.
   *
   * @param command What to start, where it runs, the folder it reports to and, in milliseconds, how long
   * a stopped group has to end by itself.
   * @param platform The platform the harness runs on, `process.platform` by default.
   * @param run Runs a command and waits for it; a fake in tests.
   */
  constructor(command: HarnessCommand, platform: NodeJS.Platform = process.platform, run: ProcessRunner = runCommand) {
    this.#command = command;
    this.#platform = platform;
    this.#run = run;
  }

  /**
   * Empties the report folder and runs the command until it exits. An abort of the signal, or a
   * `SIGINT` or `SIGTERM` of this process, stops the whole group; on Windows the group is killed with
   * `taskkill` and no signal is re-raised, elsewhere this process then gets its signal back.
   *
   * @param args Arguments added after those of the command.
   * @param signal Aborts when the harness must stop.
   * @throws {Error} When the command cannot be started, or the signal aborted before the start.
   */
  public async run(args: string[], signal: AbortSignal): Promise<void> {
    const { command, cwd, reportDir } = this.#command;
    await rm(reportDir, { recursive: true, force: true });
    signal.throwIfAborted();
    const start = harnessStart(command, [...this.#command.args, ...args], process.execPath, this.#platform);
    const child = spawn(start.command, start.args, { cwd, stdio: 'inherit', detached: true });
    await this.#supervise(child, signal);
  }

  async #supervise(child: ChildProcess, signal: AbortSignal): Promise<void> {
    const exited = new Promise<void>((resolve, reject) => {
      child.once('error', reject);
      child.once('exit', () => resolve());
    });
    let stopped: Promise<void> | undefined;
    const received: NodeJS.Signals[] = [];
    const stop = (): void => {
      stopped ??= this.#stopGroup(child.pid);
    };
    const forward = (name: NodeJS.Signals): void => {
      received.push(name);
      stop();
    };
    signal.addEventListener('abort', stop, { once: true });
    FORWARDED_SIGNALS.forEach((name) => process.on(name, forward));
    try {
      await exited;
      await stopped;
    } finally {
      signal.removeEventListener('abort', stop);
      FORWARDED_SIGNALS.forEach((name) => process.off(name, forward));
    }
    const [first] = received;
    if (first !== undefined && this.#platform !== 'win32') {
      process.kill(process.pid, first);
    }
  }

  async #stopGroup(pid: number | undefined): Promise<void> {
    if (pid === undefined) {
      return;
    }
    if (this.#platform === 'win32') {
      try {
        await this.#run('taskkill', ['/T', '/F', '/PID', String(pid)]);
      } catch {
        return;
      }
      return;
    }
    const deadline = Date.now() + (this.#command.graceMs ?? DEFAULT_GRACE_MS);
    signalGroup(pid, 'SIGTERM');
    while (signalGroup(pid, 0)) {
      if (Date.now() >= deadline) {
        signalGroup(pid, 'SIGKILL');
        return;
      }
      await delay(POLL_MS);
    }
  }
}

function signalGroup(pid: number, signal: NodeJS.Signals | 0): boolean {
  try {
    process.kill(-pid, signal);
    return true;
  } catch {
    return false;
  }
}
