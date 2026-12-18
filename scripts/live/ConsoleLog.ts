import type { CdpConnection, CdpParams } from './cdp/CdpConnection.js';

export interface ConsoleLine {
  level: string;
  text: string;
}

interface RemoteValue {
  value?: unknown;
  description?: string;
}

const TAG_START = '[VivArcDi';
const DIAGNOSTIC_LINES = 200;
const DIAGNOSTIC_WIDTH = 300;

export class ConsoleLog {
  #lines: ConsoleLine[] = [];
  #everything: ConsoleLine[] = [];
  #keepEverything: boolean;

  /**
   * Keeps the console lines of window.html that the payload's Logger wrote.
   *
   * @param cdp Connection to window.html with the Runtime domain enabled.
   * @param everything Also keeps every other console line and the thrown exceptions, for diagnostics only.
   */
  constructor(cdp: CdpConnection, everything = false) {
    cdp.on('Runtime.consoleAPICalled', (params) => this.#record(params));
    if (everything) {
      cdp.on('Runtime.exceptionThrown', (params) => this.#recordException(params));
    }
    this.#keepEverything = everything;
  }

  /**
   * @returns The last console lines of any origin and the exceptions, each cut short; empty unless asked for in the constructor.
   */
  public diagnostics(): string[] {
    return this.#everything.slice(-DIAGNOSTIC_LINES).map((line) => `${line.level}: ${line.text}`.slice(0, DIAGNOSTIC_WIDTH));
  }

  /**
   * @returns Every VivArcDi line so far, oldest first.
   */
  public get lines(): ConsoleLine[] {
    return [...this.#lines];
  }

  /**
   * @returns The VivArcDi lines logged as errors.
   */
  public get errors(): ConsoleLine[] {
    return this.#lines.filter((line) => line.level === 'error');
  }

  #record(params: CdpParams): void {
    const args = (params['args'] ?? []) as RemoteValue[];
    const words = args.map((arg) => (typeof arg.value === 'string' ? arg.value : (arg.description ?? JSON.stringify(arg.value))));
    const line = { level: String(params['type']), text: words.join(' ') };
    if (words[0]?.startsWith(TAG_START)) {
      this.#lines.push(line);
    }
    if (this.#keepEverything) {
      this.#everything.push(line);
    }
  }

  #recordException(params: CdpParams): void {
    const details = (params['exceptionDetails'] ?? {}) as { text?: string; url?: string; lineNumber?: number; exception?: RemoteValue };
    const where = details.url === undefined ? '' : ` at ${details.url}:${details.lineNumber ?? 0}`;
    this.#everything.push({ level: 'exception', text: `${details.exception?.description ?? details.text ?? 'unknown'}${where}` });
  }
}
