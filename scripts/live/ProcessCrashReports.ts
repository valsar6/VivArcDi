import { homedir } from 'node:os';
import { basename } from 'node:path';
import { CrashReports } from './CrashReports.js';
import type { CrashWait } from './CrashReports.js';
import type { LabProcess, LabRestart } from './LabRestart.js';
import type { Report } from './Report.js';

export interface ProcessReportsOptions {
  executable: string;
  profileDir: string;
  destination: string;
  lab: LabRestart;
  now: () => number;
  report: Report;
  wait?: Omit<CrashWait, 'since'>;
}

const WINDOW_GRACE_MS = 5000;
const SYSTEM_REPORTS = '/Library/Logs/DiagnosticReports';

interface Window {
  end: number;
  since: number | null;
}

function windowOf(lab: LabRestart, index: number, now: () => number): Window {
  const current = lab.processes[index] as LabProcess;
  const next = lab.processes[index + 1];
  if (next === undefined) {
    return { end: now() + WINDOW_GRACE_MS, since: current.exitedAt ?? lab.cdp?.diedAt ?? null };
  }
  return { end: Math.min((current.exitedAt ?? now()) + WINDOW_GRACE_MS, next.startedAt), since: null };
}

/**
 * Copies the crash reports of every Vivaldi process of the run into one folder. A process is matched by its
 * own time window, which ends when the next one starts; only the last one waits for a late report.
 *
 * @param options The lab, where to look and where to copy to.
 * @returns The copied files, the first process first.
 */
export async function collectProcessReports(options: ProcessReportsOptions): Promise<string[]> {
  const { lab, now, report } = options;
  const copied: string[] = [];
  for (const [index, current] of lab.processes.entries()) {
    const { end, since } = windowOf(lab, index, now);
    const found = await CrashReports.collect(
      {
        profileDir: options.profileDir,
        platform: process.platform,
        homeDir: homedir(),
        systemReportsDir: SYSTEM_REPORTS,
        processName: basename(options.executable),
        windowStart: current.startedAt,
        windowEnd: end,
        destination: options.destination,
        pid: current.pid,
        ...(index === 0 ? {} : { firstIndex: copied.length }),
      },
      since === null ? undefined : { ...options.wait, since },
    );
    if (lab.processes.length > 1) {
      report.addNote(`crash reports of process ${index + 1} of ${lab.processes.length} (pid ${current.pid ?? 'unknown'}): ${found.length}`);
    }
    copied.push(...found);
  }
  return copied;
}
