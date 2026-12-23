import { readdir, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';

const FOLDER = 'vivarcdi-triage';
const MAX_AGE_MS = 1_209_600_000;

export class TriageCache {
  /**
   * @param env The environment, for `XDG_CACHE_HOME`.
   * @param home The home directory of the operator.
   * @returns Where artifacts, sources and the lock live, outside the repository.
   */
  public static directory(env: NodeJS.ProcessEnv, home: string): string {
    return join(env['XDG_CACHE_HOME'] || join(home, '.cache'), FOLDER);
  }

  /**
   * Removes the downloads and sources older than 14 days; a later run fetches them again.
   *
   * @param directory The cache directory.
   * @param now The current time.
   */
  public static async clean(directory: string, now: Date = new Date()): Promise<void> {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name);
      if (entry.isDirectory() && now.getTime() - (await stat(path)).mtimeMs > MAX_AGE_MS) {
        await rm(path, { recursive: true, force: true });
      }
    }
  }
}
