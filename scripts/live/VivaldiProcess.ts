import { spawn } from 'node:child_process';
import { closeSync, mkdirSync, openSync } from 'node:fs';
import { readdir, readFile, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import type { ProfileProcesses } from './ProfileProcesses.js';
import { stopLab } from './ProfileStop.js';

export const DEBUG_HOST = '127.0.0.1';

const PORT_FILE = 'DevToolsActivePort';
const POLL_MS = 100;
const STALE_PROFILE_FILES = [PORT_FILE, /^Singleton/];
const START_TIMEOUT_MS = 30_000;
const MS_PER_SECOND = 1000;

/**
 * How long the first launch of a lab copy may take to open its debugging port: on macOS Gatekeeper
 * checks an ad-hoc re-signed copy at its first launch, which has taken up to 100 seconds.
 */
export const FIRST_LAUNCH_TIMEOUT_MS = 150_000;

export interface StartOptions {
  flags?: string[];
  timeoutMs?: number;
  processes?: ProfileProcesses | undefined;
}

export type ExitListener = (code: number | null, signal: NodeJS.Signals | null) => void;

export interface ChildHandle {
  readonly exitCode: number | null;
  readonly signalCode: NodeJS.Signals | null;
  readonly pid?: number | undefined;
  kill(signal: NodeJS.Signals): boolean;
  once(event: 'exit', listener: ExitListener): unknown;
}

export type Spawner = (command: string, args: string[]) => ChildHandle;

/**
 * @param logPath The file that receives the browser's standard output and standard error, appended.
 * @returns A spawner that starts the executable with both streams redirected to that file.
 */
export function spawnVivaldi(logPath: string): Spawner {
  return (command, args) => {
    mkdirSync(dirname(logPath), { recursive: true });
    const log = openSync(logPath, 'a');
    try {
      return spawn(command, args, { stdio: ['ignore', log, log] });
    } finally {
      closeSync(log);
    }
  };
}

export class VivaldiProcess {
  #child: ChildHandle;
  #endpoint: string;
  #processes: ProfileProcesses | undefined;
  #stopping = false;
  #exitListeners: ExitListener[] = [];

  private constructor(child: ChildHandle, endpoint: string, processes?: ProfileProcesses) {
    this.#child = child;
    this.#endpoint = endpoint;
    this.#processes = processes;
    child.once('exit', (code, signal) => {
      if (!this.#stopping) {
        this.#exitListeners.forEach((listener) => listener(code, signal));
      }
    });
  }

  /**
   * The command line flags of the lab Vivaldi: its own profile and a debugging port that Chromium
   * picks among the free ones of 127.0.0.1.
   *
   * @param profile The lab user data directory.
   * @param extra Additional flags, such as `--no-sandbox` on Debian.
   * @returns The flags.
   */
  public static flags(profile: string, extra: string[] = []): string[] {
    return [
      `--user-data-dir=${profile}`,
      '--remote-debugging-port=0',
      `--remote-debugging-address=${DEBUG_HOST}`,
      `--remote-allow-origins=http://${DEBUG_HOST}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--password-store=basic',
      '--use-mock-keychain',
      ...extra,
    ];
  }

  /**
   * Starts the lab Vivaldi and waits until its debugging port is known.
   *
   * @param executable The lab executable.
   * @param profile The lab user data directory.
   * @param spawner Starts the process; a fake in tests.
   * @param options Additional flags, see {@link VivaldiProcess.flags}, and how long to wait for the debugging port.
   * @returns The running process.
   * @throws {Error} When Vivaldi exits or does not open the port in time.
   */
  public static async start(
    executable: string,
    profile: string,
    spawner: Spawner,
    options: StartOptions = {},
  ): Promise<VivaldiProcess> {
    const { flags = [], timeoutMs = START_TIMEOUT_MS, processes } = options;
    await removeStaleFiles(profile);
    const child = spawner(executable, VivaldiProcess.flags(profile, flags));
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      if (child.exitCode !== null) {
        throw new Error(await exitMessage(child.exitCode, processes));
      }
      const port = await readPort(profile);
      if (port !== null) {
        return new VivaldiProcess(child, `http://${DEBUG_HOST}:${port}`, processes);
      }
      await sleep(POLL_MS);
    }
    child.kill('SIGKILL');
    throw new Error(`Vivaldi did not open the debugging port within ${Math.round(timeoutMs / MS_PER_SECOND)} seconds`);
  }

  /**
   * @returns The base URL of the debugging endpoint, e.g. `http://127.0.0.1:53211`.
   */
  public get endpoint(): string {
    return this.#endpoint;
  }

  /**
   * @returns The process id of the lab Vivaldi, when the system gave one.
   */
  public get pid(): number | undefined {
    return this.#child.pid;
  }

  /**
   * Tells a listener that the lab Vivaldi exited, unless {@link VivaldiProcess.stop} caused it.
   *
   * @param listener Receives the exit code and the signal.
   */
  public onExit(listener: ExitListener): void {
    this.#exitListeners.push(listener);
  }

  /**
   * Asks the lab Vivaldi to quit and waits for its exit; the exit does not count as a crash.
   *
   * @param close Sends the quit request, e.g. `Browser.close` over the debugging connection; its failure is ignored.
   * @param graceMs How long to wait for the exit.
   * @returns True when the process exited within the grace, false when it is still running.
   */
  public async quit(close: () => Promise<unknown>, graceMs: number): Promise<boolean> {
    this.#stopping = true;
    if (this.#child.exitCode !== null || this.#child.signalCode !== null) {
      return true;
    }
    const exited = new Promise<void>((resolve) => this.#child.once('exit', () => resolve()));
    void close().catch(() => undefined);
    const grace = new AbortController();
    const late = sleep(graceMs, 'late', { signal: grace.signal }).catch(() => 'cancelled');
    const outcome = await Promise.race([exited.then(() => 'exited'), late]);
    grace.abort();
    return outcome === 'exited';
  }

  /**
   * Stops the Vivaldi this harness started: asks it to quit, then kills it; with the processes of the
   * lab profile known, it stops every process left on that profile too.
   *
   * @returns The number of processes stopped.
   */
  public async stop(): Promise<number> {
    this.#stopping = true;
    return stopLab(this.#child, this.#processes);
  }
}

async function exitMessage(code: number, processes: ProfileProcesses | undefined): Promise<string> {
  const message = `Vivaldi exited with code ${code} before opening the debugging port`;
  if (processes === undefined) {
    return message;
  }
  return `${message}; processes on the lab profile: ${processes.describe(await processes.list())}`;
}

/**
 * Deletes what a Vivaldi that ran before left in a reused profile: its port file and its singleton
 * lock, which would make the new browser hand over to the old one or hide its new port.
 *
 * @param profile The lab user data directory.
 */
export async function removeStaleFiles(profile: string): Promise<void> {
  const names = await readdir(profile).catch(() => [] as string[]);
  const stale = names.filter((name) => STALE_PROFILE_FILES.some((rule) => (typeof rule === 'string' ? rule === name : rule.test(name))));
  await Promise.all(stale.map((name) => rm(join(profile, name), { force: true, recursive: true })));
}

async function readPort(profile: string): Promise<number | null> {
  try {
    const [line] = (await readFile(join(profile, PORT_FILE), 'utf8')).split('\n');
    const port = Number(line);
    return Number.isInteger(port) && port > 0 ? port : null;
  } catch {
    return null;
  }
}
