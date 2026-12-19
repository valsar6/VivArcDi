export interface ProfileProcess {
  pid: number;
  type: string;
  started: string;
}

export type CommandRunner = (command: string, args: string[]) => Promise<string>;

export type Signaller = (pid: number, signal: NodeJS.Signals) => void;

const WINDOWS_SCRIPT =
  `Get-CimInstance Win32_Process -Filter "Name='vivaldi.exe'" | ForEach-Object { '' + $_.ProcessId + '|' + $_.CreationDate.ToString('HH:mm:ss') + '|' + $_.CommandLine }`;
const PS_LINE = /^\s*(\d+)\s+\S+\s+\S+\s+\d+\s+(\d{2}:\d{2}:\d{2})\s+\d{4}\s+(.*)$/;
const WINDOWS_LINE = /^(\d+)\|([^|]*)\|(.*)$/;
const TYPE_FLAG = /--type=(\S+)/;
const BROWSER_TYPE = 'browser';

interface Row {
  pid: number;
  started: string;
  command: string;
}

function defaultSignal(pid: number, signal: NodeJS.Signals): void {
  try {
    process.kill(pid, signal);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ESRCH') {
      throw error;
    }
  }
}

function parseLine(line: string, pattern: RegExp): Row | undefined {
  const found = pattern.exec(line);
  if (found === null) {
    return undefined;
  }
  const [, pid, started, command] = found;
  return { pid: Number(pid), started: started ?? '', command: (command ?? '').trim() };
}

function toProcess(row: Row): ProfileProcess {
  return { pid: row.pid, type: TYPE_FLAG.exec(row.command)?.[1] ?? BROWSER_TYPE, started: row.started };
}

/** Reads the system's process table and keeps the processes that run on the lab profile. */
export class ProfileProcesses {
  readonly #profile: string;
  readonly #platform: NodeJS.Platform;
  readonly #run: CommandRunner;
  readonly #signal: Signaller;

  /**
   * @param profile Path of the lab profile, as it is on the command lines.
   * @param platform Platform of the run; decides how the table is read.
   * @param run Runs a command and returns its standard output.
   * @param signal Sends a signal to a pid; defaults to `process.kill`, ignoring a process already gone.
   */
  constructor(profile: string, platform: NodeJS.Platform, run: CommandRunner, signal: Signaller = defaultSignal) {
    this.#profile = profile;
    this.#platform = platform;
    this.#run = run;
    this.#signal = signal;
  }

  /**
   * @returns The platform the table is read for.
   */
  public get platform(): NodeJS.Platform {
    return this.#platform;
  }

  /**
   * Lists the processes whose command line names the lab profile.
   *
   * @returns Pid, type (`--type=` value or `browser`) and start time of each one.
   */
  public async list(): Promise<ProfileProcess[]> {
    const windows = this.#platform === 'win32';
    const output = windows
      ? await this.#run('powershell.exe', ['-NoProfile', '-Command', WINDOWS_SCRIPT])
      : await this.#run('ps', ['-axww', '-o', 'pid=,lstart=,command=']);
    const rows = output.split(/\r?\n/).map((line) => parseLine(line, windows ? WINDOWS_LINE : PS_LINE));
    return rows.filter((row): row is Row => row !== undefined && this.#onProfile(row.command)).map(toProcess);
  }

  #onProfile(command: string): boolean {
    if (this.#platform === 'win32') {
      return command.toLowerCase().includes(this.#profile.toLowerCase());
    }
    return command.includes(this.#profile);
  }

  /**
   * Ends a process and its children on Windows; a process already gone is not an error.
   *
   * @param pid Pid of the main process.
   */
  public async stopTree(pid: number): Promise<void> {
    try {
      await this.#run('taskkill', ['/T', '/F', '/PID', String(pid)]);
    } catch {
      return;
    }
  }

  /**
   * Sends a signal to each process.
   *
   * @param processes Processes to signal.
   * @param signal Signal to send.
   */
  public kill(processes: readonly ProfileProcess[], signal: NodeJS.Signals): void {
    for (const entry of processes) {
      this.#signal(entry.pid, signal);
    }
  }

  /**
   * Lists until no process is left on the profile or the wait ends.
   *
   * @param waitMs Longest wait.
   * @param pollMs Time between two listings.
   * @returns The processes left; empty when the profile is free.
   */
  public async waitUntilFree(waitMs: number, pollMs: number): Promise<ProfileProcess[]> {
    const deadline = Date.now() + waitMs;
    let left = await this.list();
    while (left.length > 0 && Date.now() < deadline) {
      await new Promise<void>((resolve) => setTimeout(resolve, pollMs));
      left = await this.list();
    }
    return left;
  }

  /**
   * Writes the processes for a message.
   *
   * @param processes Processes to write.
   * @returns `<pid> <type> started <time>` joined by `; `, or `none`.
   */
  public describe(processes: readonly ProfileProcess[]): string {
    if (processes.length === 0) {
      return 'none';
    }
    return processes.map((entry) => `${entry.pid} ${entry.type} started ${entry.started}`).join('; ');
  }
}
