import { ACTIVE_WAIT_MS, waitForActiveLine } from './checks/BootCheck.js';
import type { ConsoleLog } from './ConsoleLog.js';

/**
 * How long the lab waits for the active line before it injects the payload a second time.
 */
export const ACTIVE_RETRY_MS = 10_000;

export interface ActiveWait {
  console: ConsoleLog;
  first: boolean;
  waitMs: number | undefined;
  retryMs: number | undefined;
  failure: () => Error | null;
  reinject: (() => Promise<void>) | null;
}

/**
 * Waits for the active line; after the retry time it injects once more and waits for the rest of the budget.
 * The first launch only gets the second injection: the run waits for its line afterwards.
 * Without a second injection (a restart that loads the payload without a reload) it waits the whole budget once.
 *
 * @param wait The console, the budget, the dead-connection check and the second injection.
 * @throws {Error} When the line does not appear in the new window, or the connection is dead.
 */
export async function waitForActive(wait: ActiveWait): Promise<void> {
  const { console, failure, reinject } = wait;
  const [waitMs, retryMs] = budgets(wait);
  const appears = async (ms: number): Promise<boolean> => (await waitForActiveLine(console, ms, failure)) !== null;
  if (reinject === null || waitMs <= retryMs) {
    const appeared = await appears(waitMs);
    return reinject !== null && wait.first ? undefined : required(appeared);
  }
  if (await appears(retryMs)) {
    return;
  }
  await reinject();
  if (!wait.first) {
    required(await appears(waitMs - retryMs));
  }
}

function required(appeared: boolean): void {
  if (!appeared) {
    fail();
  }
}

function fail(): never {
  throw new Error('no active line: the active line did not appear in the new window');
}

function budgets({ waitMs = ACTIVE_WAIT_MS, retryMs = ACTIVE_RETRY_MS }: ActiveWait): [number, number] {
  return [waitMs, retryMs];
}
