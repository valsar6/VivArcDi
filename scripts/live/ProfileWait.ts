export interface ProfileWatch {
  waitUntilFree(waitMs: number, pollMs: number): Promise<readonly unknown[]>;
  describe(processes: readonly unknown[]): string;
}

/**
 * How long a restart waits for every process on the lab profile to end before it fails.
 */
export const PROFILE_WAIT_MS = 10_000;

/**
 * How often a restart looks for processes left on the lab profile.
 */
export const PROFILE_POLL_MS = 250;

const MS_PER_SECOND = 1000;

/**
 * Waits until no process runs on the lab profile.
 *
 * @param watch The look at the processes of the profile.
 * @param waitMs How long to wait.
 * @throws {Error} When processes are still there after the wait, naming them.
 */
export async function waitForFreeProfile(watch: ProfileWatch, waitMs: number): Promise<void> {
  const left = await watch.waitUntilFree(waitMs, PROFILE_POLL_MS);
  if (left.length > 0) {
    throw new Error(`processes still on the lab profile after ${waitMs / MS_PER_SECOND} s: ${watch.describe(left)}`);
  }
}
