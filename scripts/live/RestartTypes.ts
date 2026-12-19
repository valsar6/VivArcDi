import type { Driver } from './Driver.js';
import type { ConsoleLog } from './ConsoleLog.js';
import type { ExitListener } from './VivaldiProcess.js';

export interface RestartOptions {
  /** False to relaunch without registering the payload, reloading or waiting for the active line. */
  inject?: boolean;
}

export interface LabControl {
  restart(options?: RestartOptions): Promise<Driver>;
  /** Reloads window.html, registering the bootstrap first when this window has none; returns what it did. */
  reload(): Promise<string>;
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

