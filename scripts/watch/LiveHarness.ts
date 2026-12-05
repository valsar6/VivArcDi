import { spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import { rm } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';

export interface HarnessCommand {
  command: string;
  args: string[];
  cwd: string;
  reportDir: string;
  graceMs?: number;
}

const DEFAULT_GRACE_MS = 10_000;
const POLL_MS = 100;
const FORWARDED_SIGNALS = ['SIGINT', 'SIGTERM'] as const;

export class LiveHarness {
  #command: HarnessCommand;

  /**
   * Runs the live harness in its own process group, so that all of it can be stopped.
   *
   * @param command What to start, where it runs, the folder it reports to and, in milliseconds, how long
   * a stopped group has to end by itself.
   */
  constructor(command: HarnessCommand) {
    this.#command = command;
  }

  /**
   * Empties the report folder and runs the command until it exits. An abort of the signal, or a
   * `SIGINT` or `SIGTERM` of this process, stops the whole group; this process then gets its signal back.
   *
   * @param args Arguments added after those of the command.
   * @param signal Aborts when the harness must stop.
   * @throws {Error} When the command cannot be started, or the signal aborted before the start.
   */
  public async run(args: string[], signal: AbortSignal): Promise<void> {
    const { command, cwd, reportDir } = this.#command;
    await rm(reportDir, { recursive: true, force: true });
    signal.throwIfAborted();
    const child = spawn(command, [...this.#command.args, ...args], { cwd, stdio: 'inherit', detached: true });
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
    if (first !== undefined) {
      process.kill(process.pid, first);
    }
  }

  async #stopGroup(pid: number | undefined): Promise<void> {
    if (pid === undefined) {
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
