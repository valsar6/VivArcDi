import { ACTIVE_WAIT_MS, waitForActiveLine } from './checks/BootCheck.js';
import type { ConsoleLog } from './ConsoleLog.js';

/**
 * How long the lab waits for the active line before it injects the payload a second time.
 */
export const ACTIVE_RETRY_MS = 10_000;

/**
 * How long a restart waits for the active line: on Windows the payload needs 6 to 23 s to load.
 */
export const RESTART_ACTIVE_WAIT_MS = 60_000;

export interface ActiveWait {
  console: ConsoleLog;
  first: boolean;
  waitMs: number | undefined;
  retryMs: number | undefined;
  failure: () => Error | null;
  reinject: () => Promise<void>;
}

/**
 * Waits for the active line; after the retry time it injects once more and waits for the rest of the budget.
 * The first launch only gets the second injection: the run waits for its line afterwards.
 * A restart never injects again: the second injection blanks the new window.
 *
 * @param wait The console, the budget, the dead-connection check and the second injection.
 * @throws {Error} When the line does not appear in the new window, or the connection is dead.
 */
export async function waitForActive(wait: ActiveWait): Promise<void> {
  const { console, first, failure, reinject } = wait;
  const [waitMs, retryMs] = budgets(wait);
  const appears = async (ms: number): Promise<boolean> => (await waitForActiveLine(console, ms, failure)) !== null;
  if (waitMs <= retryMs) {
    return first || (await appears(waitMs)) ? undefined : fail();
  }
  if (!first) {
    return (await appears(waitMs)) ? undefined : fail();
  }
  if (!(await appears(retryMs))) {
    await reinject();
  }
}

function fail(): never {
  throw new Error('the active line did not appear in the new window');
}

function budgets({ waitMs = ACTIVE_WAIT_MS, retryMs = ACTIVE_RETRY_MS }: ActiveWait): [number, number] {
  return [waitMs, retryMs];
}
