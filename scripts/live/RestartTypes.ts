import type { Driver } from './Driver.js';
import type { ConsoleLog } from './ConsoleLog.js';
import type { ExitListener } from './VivaldiProcess.js';

export interface LabControl {
  restart(): Promise<Driver>;
}

export interface RunningVivaldi {
  endpoint: string;
  readonly pid?: number | undefined;
  onExit(listener: ExitListener): void;
  quit(close: () => Promise<unknown>, graceMs: number): Promise<boolean>;
  stop(): Promise<void>;
}

export interface LabProcess {
  pid: number | undefined;
  startedAt: number;
  exitedAt: number | null;
}

export interface Opened {
  driver: Driver;
  console: ConsoleLog;
}

