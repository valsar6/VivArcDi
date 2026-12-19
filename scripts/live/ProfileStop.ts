import { setTimeout as sleep } from 'node:timers/promises';
import type { ProfileProcesses } from './ProfileProcesses.js';
import type { ChildHandle } from './VivaldiProcess.js';

const STOP_GRACE_MS = 5_000;
const POLL_MS = 100;

function hasExited(child: ChildHandle): boolean {
  return child.exitCode !== null || child.signalCode !== null;
}

async function endChild(child: ChildHandle, first: () => unknown): Promise<number> {
  if (hasExited(child)) {
    return 0;
  }
  const exited = new Promise<void>((resolve) => child.once('exit', () => resolve()));
  await first();
  const grace = new AbortController();
  const late = sleep(STOP_GRACE_MS, 'late', { signal: grace.signal }).catch(() => 'cancelled');
  const outcome = await Promise.race([exited.then(() => 'exited'), late]);
  grace.abort();
  if (outcome === 'late') {
    child.kill('SIGKILL');
    await exited;
  }
  return 1;
}

async function sweep(processes: ProfileProcesses): Promise<void> {
  processes.kill(await processes.list(), 'SIGTERM');
  processes.kill(await processes.waitUntilFree(STOP_GRACE_MS, POLL_MS), 'SIGKILL');
}

/**
 * Stops the lab Vivaldi and, when the processes of the profile are known, every process left on it.
 *
 * @param child The process the harness started.
 * @param processes The processes of the lab profile; without it only the child is stopped.
 * @returns The number of processes stopped.
 */
export async function stopLab(child: ChildHandle, processes?: ProfileProcesses): Promise<number> {
  if (processes === undefined) {
    return endChild(child, () => child.kill('SIGTERM'));
  }
  const listed = await processes.list();
  const windows = processes.platform === 'win32' && child.pid !== undefined;
  const ran = await endChild(child, () => (windows ? processes.stopTree(child.pid ?? 0) : child.kill('SIGTERM')));
  if (!windows) {
    await sweep(processes);
  } else if (ran === 0) {
    processes.kill(listed, 'SIGKILL');
  }
  return Math.max(listed.length, ran);
}
