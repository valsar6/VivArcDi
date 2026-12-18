import { copyFile, mkdir, readdir, readFile, stat } from 'node:fs/promises';
import { basename, join } from 'node:path';

export interface CrashReportOptions {
  profileDir: string;
  platform: NodeJS.Platform;
  homeDir: string;
  systemReportsDir: string;
  processName: string;
  windowStart: number;
  windowEnd: number;
  destination: string;
  pid?: number | undefined;
  firstIndex?: number;
}

export interface CrashWait {
  since: number;
  intervalMs?: number;
  limitMs?: number;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
}

/**
 * Pause between two scans while waiting for a late crash report.
 */
export const CRASH_POLL_MS = 500;

/**
 * Longest time to wait for a crash report after the browser exited.
 */
export const CRASH_WAIT_LIMIT_MS = 15_000;

const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

export class CrashReports {
  /**
   * Copies the crash dumps and diagnostic reports a lab run left, never symbolising them.
   *
   * @param options Where to look, which run to match and where to copy to.
   * @param wait When given, scans again every interval until a report appears or the limit passes, counted from `since`.
   * @returns The copied files, empty when nothing matched or the folders do not exist.
   */
  public static async collect(options: CrashReportOptions, wait?: CrashWait): Promise<string[]> {
    if (wait === undefined) {
      return scan(options);
    }
    return poll(options, wait);
  }
}

async function poll(options: CrashReportOptions, wait: CrashWait): Promise<string[]> {
  const now = wait.now ?? Date.now;
  const sleep = wait.sleep ?? pause;
  const interval = wait.intervalMs ?? CRASH_POLL_MS;
  const deadline = wait.since + (wait.limitMs ?? CRASH_WAIT_LIMIT_MS);
  for (;;) {
    const copied = await scan({ ...options, windowEnd: Math.max(options.windowEnd, now()) });
    if (copied.length > 0 || now() >= deadline) {
      return copied;
    }
    await sleep(interval);
  }
}

async function scan(options: CrashReportOptions): Promise<string[]> {
  const candidates = [...(await dumpFiles(options)), ...(await diagnosticFiles(options))];
  const copied: string[] = [];
  for (const source of candidates) {
    if (await insideWindow(source, options)) {
      copied.push(await copyInto(source, options.destination, (options.firstIndex ?? 0) + copied.length));
    }
  }
  return copied;
}

async function dumpFiles(options: CrashReportOptions): Promise<string[]> {
  const root = options.platform === 'darwin' ? 'Crashpad' : 'Crash Reports';
  const found: string[] = [];
  for (const state of ['pending', 'completed']) {
    found.push(...(await listFiles(join(options.profileDir, root, state), (name) => name.endsWith('.dmp'))));
  }
  return found;
}

async function diagnosticFiles(options: CrashReportOptions): Promise<string[]> {
  if (options.platform !== 'darwin') {
    return [];
  }
  const folders = [join(options.homeDir, 'Library', 'Logs', 'DiagnosticReports'), options.systemReportsDir];
  const found: string[] = [];
  for (const folder of folders) {
    found.push(...(await listFiles(folder, (name) => name.endsWith('.ips') && name.startsWith(options.processName))));
  }
  const owned: string[] = [];
  for (const path of found) {
    if (options.pid !== undefined && (await reportPid(path)) === options.pid) {
      owned.push(path);
    }
  }
  return owned;
}

async function reportPid(path: string): Promise<number | null> {
  try {
    const text = await readFile(path, 'utf8');
    const body: unknown = JSON.parse(text.slice(text.indexOf('\n') + 1));
    const pid = (body as { pid?: unknown }).pid;
    return typeof pid === 'number' ? pid : null;
  } catch {
    return null;
  }
}

async function listFiles(folder: string, accepts: (name: string) => boolean): Promise<string[]> {
  try {
    const names = await readdir(folder);
    return names.filter(accepts).map((name) => join(folder, name));
  } catch {
    return [];
  }
}

async function insideWindow(path: string, options: CrashReportOptions): Promise<boolean> {
  try {
    const modified = (await stat(path)).mtimeMs;
    return modified >= options.windowStart && modified <= options.windowEnd;
  } catch {
    return false;
  }
}

async function copyInto(source: string, destination: string, index: number): Promise<string> {
  await mkdir(destination, { recursive: true });
  const target = join(destination, `${index}-${basename(source)}`);
  await copyFile(source, target);
  return target;
}
