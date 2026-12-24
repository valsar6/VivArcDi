import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const LOCK_FILE = 'lock';

export type ProcessProbe = (pid: number) => boolean;

function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'EPERM';
  }
}

export class TriageLock {
  #file: string;

  private constructor(file: string) {
    this.#file = file;
  }

  /**
   * @param directory The cache directory, created when missing.
   * @param probe Tells whether a process is running.
   * @returns The lock of this run.
   * @throws {Error} When a running process holds it.
   */
  public static async acquire(directory: string, probe: ProcessProbe = isAlive): Promise<TriageLock> {
    await mkdir(directory, { recursive: true });
    const file = join(directory, LOCK_FILE);
    if (!(await TriageLock.#create(file))) {
      const pid = Number(await readFile(file, 'utf8'));
      if (pid > 0 && probe(pid)) {
        throw new Error(`another triage is running (pid ${pid})`);
      }
      await rm(file, { force: true });
      if (!(await TriageLock.#create(file))) {
        throw new Error('another triage is running');
      }
    }
    return new TriageLock(file);
  }

  /**
   * @param directory The cache directory.
   * @param work The run to protect.
   * @returns What the work returns; the lock is released also when it throws.
   */
  public static async hold<Result>(directory: string, work: () => Promise<Result>): Promise<Result> {
    const lock = await TriageLock.acquire(directory);
    try {
      return await work();
    } finally {
      await lock.release();
    }
  }

  public async release(): Promise<void> {
    await rm(this.#file, { force: true });
  }

  static async #create(file: string): Promise<boolean> {
    try {
      await writeFile(file, String(process.pid), { flag: 'wx' });
      return true;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'EEXIST') {
        return false;
      }
      throw error;
    }
  }
}
