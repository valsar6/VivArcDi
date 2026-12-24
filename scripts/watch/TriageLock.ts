import { LockDirectory } from './LockDirectory.js';
import type { ProcessProbe } from './LockDirectory.js';

const OWNER = 'triage';

export class TriageLock {
  /**
   * @param directory The cache directory, created when missing.
   * @param probe Tells whether a process is running.
   * @returns The lock of this run.
   * @throws {Error} When a running process holds it.
   */
  public static acquire(directory: string, probe?: ProcessProbe): Promise<LockDirectory> {
    return LockDirectory.acquire(directory, OWNER, probe);
  }

  /**
   * @param directory The cache directory.
   * @param work The run to protect.
   * @returns What the work returns; the lock is released also when it throws.
   */
  public static hold<Result>(directory: string, work: () => Promise<Result>): Promise<Result> {
    return LockDirectory.hold(directory, OWNER, work);
  }
}
