import { copyFile, mkdir, readdir, stat } from 'node:fs/promises';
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
}

export class CrashReports {
  /**
   * Copies the crash dumps and diagnostic reports a lab run left, never symbolising them.
   *
   * @param options Where to look, which run to match and where to copy to.
   * @returns The copied files, empty when nothing matched or the folders do not exist.
   */
  public static async collect(options: CrashReportOptions): Promise<string[]> {
    const candidates = [...(await dumpFiles(options)), ...(await diagnosticFiles(options))];
    const copied: string[] = [];
    for (const source of candidates) {
      if (await insideWindow(source, options)) {
        copied.push(await copyInto(source, options.destination, copied.length));
      }
    }
    return copied;
  }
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
  return found;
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
