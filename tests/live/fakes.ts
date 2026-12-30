import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { CdpConnection } from '../../scripts/live/cdp/CdpConnection.js';
import type { CdpParams, CdpSocket } from '../../scripts/live/cdp/CdpConnection.js';
import type { LabControl } from '../../scripts/live/LabRestart.js';
import type { PageEvaluator } from '../../scripts/live/ExtensionPinner.js';
import type { ChildHandle, ExitListener } from '../../scripts/live/VivaldiProcess.js';
import type { CommandRunner, Signaller } from '../../scripts/live/ProfileProcesses.js';

export type Responder = (method: string, params: CdpParams) => CdpParams | { error: string };

export class FakeSocket implements CdpSocket {
  sent: Array<{ id: number; method: string; params: CdpParams }> = [];
  closed = false;
  #listener: (event: { data: unknown }) => void = () => {};
  #closeListener: () => void = () => {};
  #responder: Responder;

  constructor(responder: Responder = () => ({})) {
    this.#responder = responder;
  }

  send(text: string): void {
    const message = JSON.parse(text) as { id: number; method: string; params: CdpParams };
    this.sent.push(message);
    const reply = this.#responder(message.method, message.params);
    const body = 'error' in reply ? { id: message.id, error: { message: reply.error } } : { id: message.id, result: reply };
    queueMicrotask(() => this.#listener({ data: JSON.stringify(body) }));
  }

  close(): void {
    this.closed = true;
  }

  addEventListener(type: 'message', listener: (event: { data: unknown }) => void): void;
  addEventListener(type: 'close', listener: () => void): void;
  addEventListener(type: 'message' | 'close', listener: (event: { data: unknown }) => void): void {
    if (type === 'close') {
      this.#closeListener = listener as () => void;
    } else {
      this.#listener = listener;
    }
  }

  emitClose(): void {
    this.#closeListener();
  }

  emit(method: string, params: CdpParams): void {
    this.#listener({ data: JSON.stringify({ method, params }) });
  }

  methods(): string[] {
    return this.sent.map((message) => message.method);
  }
}

export function fakeCdp(responder?: Responder): { cdp: CdpConnection; socket: FakeSocket } {
  const socket = new FakeSocket(responder);
  return { cdp: new CdpConnection(socket), socket };
}

export function consoleEvent(type: string, ...words: string[]): CdpParams {
  return { type, args: words.map((value) => ({ type: 'string', value })) };
}

export class FakeChild implements ChildHandle {
  exitCode: number | null = null;
  signalCode: NodeJS.Signals | null = null;
  pid: number | undefined = 4242;
  signals: NodeJS.Signals[] = [];
  #exit: ExitListener[] = [];

  kill(signal: NodeJS.Signals): boolean {
    this.signals.push(signal);
    this.exitCode = 0;
    this.exit(0, signal);
    return true;
  }

  exit(code: number | null, signal: NodeJS.Signals | null): void {
    this.#exit.forEach((listener) => listener(code, signal));
  }

  once(_event: 'exit', listener: ExitListener): unknown {
    this.#exit.push(listener);
    return this;
  }
}

const temporary: string[] = [];

process.once('exit', () => temporary.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

export function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'vivarcdi-live-test-'));
  temporary.push(dir);
  return dir;
}

export function writeJson(path: string, value: unknown): void {
  writeFileSync(path, JSON.stringify(value));
}

export interface FakePage extends PageEvaluator {
  expressions: string[];
}

export function fakePage(vivaldi: object): FakePage {
  const expressions: string[] = [];
  return {
    expressions,
    evaluate: async <T>(expression: string): Promise<T> => {
      expressions.push(expression);
      const value: unknown = await runInNewContext(expression, { vivaldi });
      return JSON.parse(JSON.stringify(value)) as T;
    },
  };
}

/**
 * Answers what the lab asks window.html before the payload starts (spec 114): the poll for the interface finds
 * `#browser` after `missingPolls` misses, and the import of the deployed loader succeeds.
 *
 * @param params The parameters of a `Runtime.evaluate`.
 * @param polls The count of polls so far, kept by the caller for one window.
 * @param missingPolls Polls that find no interface before it appears; Infinity for never.
 * @returns The reply, or undefined for any other expression.
 */
export function answerLabWindow(params: CdpParams, polls: { count: number }, missingPolls = 0): CdpParams | undefined {
  const expression = String(params['expression']);
  if (expression.includes('import(')) {
    return { result: { type: 'string', value: 'loaded' } };
  }
  if (expression.startsWith('document.querySelector(')) {
    polls.count++;
    return { result: { type: 'boolean', value: polls.count > missingPolls } };
  }
  return undefined;
}

/**
 * @param socket A fake connection to window.html.
 * @returns The expressions it evaluated, in order.
 */
export function evaluations(socket: FakeSocket): string[] {
  return socket.sent.filter((message) => message.method === 'Runtime.evaluate').map((message) => String(message.params['expression']));
}

export const NO_LAB: LabControl = {
  restart: () => Promise.reject(new Error('this test cannot restart Vivaldi')),
  privateWindow: () => Promise.reject(new Error('this test cannot open a private window')),
  secondWindow: () => Promise.reject(new Error('this test cannot open a second window')),
};

export interface FakeProcessRow {
  pid: number;
  parent: number;
  started: string;
  command: string;
}

export interface FakeProcessTable {
  run: CommandRunner;
  signal: Signaller;
  rows: FakeProcessRow[];
  commands: string[];
}

function descendantsOf(rows: readonly FakeProcessRow[], pid: number): Set<number> {
  const found = new Set<number>([pid]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const row of rows) {
      if (found.has(row.parent) && !found.has(row.pid)) {
        found.add(row.pid);
        grew = true;
      }
    }
  }
  return found;
}

export function fakeProcessTable(initial: FakeProcessRow[]): FakeProcessTable {
  const table: FakeProcessTable = {
    rows: [...initial],
    commands: [],
    run: async (command, args) => {
      table.commands.push(`${command} ${args.join(' ')}`);
      if (command === 'powershell.exe') {
        return table.rows.map((row) => `${row.pid}|${row.started}|${row.command}\r\n`).join('');
      }
      if (command === 'ps') {
        return table.rows.map((row) => `  ${row.pid} Sat Dec 20 ${row.started} 2026 ${row.command}\n`).join('');
      }
      if (command === 'taskkill') {
        const gone = descendantsOf(table.rows, Number(args[args.indexOf('/PID') + 1]));
        table.rows = table.rows.filter((row) => !gone.has(row.pid));
      }
      return '';
    },
    signal: (pid) => {
      table.rows = table.rows.filter((row) => row.pid !== pid);
    },
  };
  return table;
}
