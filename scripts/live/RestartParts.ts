import type { CdpConnection } from './cdp/CdpConnection.js';
import type { Cleanup } from './Cleanup.js';
import type { ConsoleLog } from './ConsoleLog.js';
import type { Driver } from './Driver.js';
import type { LabWindowControl } from './LabWindow.js';
import type { PrivateWindowSettings } from './PrivateWindows.js';
import type { ProfileWatch } from './ProfileWait.js';
import type { Report } from './Report.js';
import type { ExitListener } from './VivaldiProcess.js';

export interface RunningVivaldi {
  endpoint: string;
  readonly pid?: number | undefined;
  onExit(listener: ExitListener): void;
  quit(close: () => Promise<unknown>, graceMs: number): Promise<boolean>;
  stop(): Promise<number>;
}

export interface LabProcess {
  pid: number | undefined;
  startedAt: number;
  exitedAt: number | null;
}

export interface RestartParts extends PrivateWindowSettings {
  executable: string;
  profile: string;
  launch(executable: string, profile: string): Promise<RunningVivaldi>;
  attach(endpoint: string): Promise<CdpConnection>;
  labWindow(driver: Driver): LabWindowControl;
  pinExtensions(driver: Driver): Promise<void>;
  report: Report;
  cleanup: Cleanup;
  now?: (() => number) | undefined;
  platform?: NodeJS.Platform | undefined;
  quitGraceMs?: number | undefined;
  activeWaitMs?: number | undefined;
  interfaceWaitMs?: number | undefined;
  profileProcesses?: ProfileWatch | undefined;
  profileWaitMs?: number | undefined;
}

export interface Opened {
  driver: Driver;
  console: ConsoleLog;
}
