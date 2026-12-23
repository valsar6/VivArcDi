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

export class LockDirectory {
  #file: string;

  private constructor(file: string) {
    this.#file = file;
  }

  /**
   * @param directory The cache directory, created when missing.
   * @param owner What runs under the lock, named in the error.
   * @param probe Tells whether a process is running.
   * @returns The lock of this run.
   * @throws {Error} When a running process holds it.
   */
  public static async acquire(directory: string, owner: string, probe: ProcessProbe = isAlive): Promise<LockDirectory> {
    await mkdir(directory, { recursive: true });
    const file = join(directory, LOCK_FILE);
    if (!(await LockDirectory.#create(file))) {
      const pid = Number(await readFile(file, 'utf8'));
      if (pid > 0 && probe(pid)) {
        throw new Error(`another ${owner} is running (pid ${pid})`);
      }
      await rm(file, { force: true });
      if (!(await LockDirectory.#create(file))) {
        throw new Error(`another ${owner} is running`);
      }
    }
    return new LockDirectory(file);
  }

  /**
   * @param directory The cache directory.
   * @param owner What runs under the lock.
   * @param work The run to protect.
   * @returns What the work returns; the lock is released also when it throws.
   */
  public static async hold<Result>(directory: string, owner: string, work: () => Promise<Result>): Promise<Result> {
    const lock = await LockDirectory.acquire(directory, owner);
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
