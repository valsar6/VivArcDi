/* eslint-disable @typescript-eslint/no-magic-numbers -- temporary probe branch, never merged */
import { execFileSync } from 'node:child_process';
import { readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';

function entries(folder: string, depth: number): string[] {
  let names: string[];
  try {
    names = readdirSync(folder);
  } catch (error) {
    return [`${folder}: ${String(error)}`];
  }
  return names.flatMap((name) => {
    const path = join(folder, name);
    let line: string;
    let isDirectory = false;
    try {
      const stat = statSync(path);
      isDirectory = stat.isDirectory();
      line = `${path} ${isDirectory ? 'dir' : stat.size} ${stat.mtime.toISOString().slice(11, 19)}`;
    } catch (error) {
      line = `${path} ${String(error)}`;
    }
    const inner = isDirectory && depth > 0 && name !== 'resources' && name !== 'Locales' ? entries(path, depth - 1) : [];
    return [line, ...inner];
  });
}

function processes(root: string): string[] {
  const filter = root.replace(/'/g, "''");
  const script =
    `Get-CimInstance Win32_Process | Where-Object { $_.ExecutablePath -like '${filter}*' } | ForEach-Object { '' + $_.ProcessId + '<' + $_.ParentProcessId + ' ' + $_.CreationDate.ToString('HH:mm:ss.fff') + ' ' + $_.Name + ' ' + $_.CommandLine }`;
  try {
    return execFileSync('powershell.exe', ['-NoProfile', '-Command', script], { encoding: 'utf8', timeout: 30_000, windowsHide: true })
      .split(/\r?\n/)
      .filter((line) => line.trim() !== '' && !line.includes('--type='));
  } catch (error) {
    return [`process listing failed: ${String(error)}`];
  }
}

/**
 * Temporary probe: the browser processes of the lab copy with full command lines, and the files of its Application folder.
 *
 * @param executable The lab vivaldi.exe.
 * @param when What the lab is doing.
 * @param note Adds a note to the report.
 */
export function windowsProbe(executable: string, when: string, note: (text: string) => void): void {
  if (process.platform !== 'win32') {
    return;
  }
  const application = dirname(executable);
  const root = dirname(dirname(application));
  const now = new Date().toISOString().slice(11, 23);
  note(`probe ${when} at ${now} UTC processes: ${processes(root).join(' || ')}`);
  note(`probe ${when} files: ${entries(application, 2).join(' || ')}`);
}
