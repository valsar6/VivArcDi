import type { CdpConnection } from '../../scripts/live/cdp/CdpConnection.js';
import type { CdpParams } from '../../scripts/live/cdp/CdpConnection.js';
import type { TargetInfo } from '../../scripts/live/cdp/WindowTarget.js';
import { answerLabWindow, fakeCdp } from './fakes.js';
import type { FakeSocket } from './fakes.js';

export const NORMAL_SOCKET = 'ws://127.0.0.1:1001/devtools/page/normal';
export const PRIVATE_SOCKET = 'ws://127.0.0.1:1001/devtools/page/private';
export const PRIVATE_ID = 7;

export interface PrivateWindowOptions {
  /** Whether the window.html target of the private window appears in the list. */
  appears?: boolean;
  /** Polls of its interface that find no #browser; Infinity for never. */
  missingPolls?: number;
  refuseImport?: boolean;
  createFails?: boolean;
}

/**
 * What the lab Vivaldi answers about a private window: the creation and the removal asked of the normal window,
 * the target list and the connection to the new window.
 */
export class FakePrivateWindow {
  public readonly sockets: FakeSocket[] = [];
  #options: PrivateWindowOptions;
  #events: string[];
  #opened = false;

  /**
   * @param options What the fake window does.
   * @param events The log of the run, which receives one line per step.
   */
  constructor(options: PrivateWindowOptions | undefined, events: string[]) {
    this.#options = options ?? {};
    this.#events = events;
  }

  /**
   * @param expression An expression the normal window evaluates.
   * @param otherwise The answer to any expression that neither creates nor removes a window.
   * @returns The reply.
   */
  public answerNormal(expression: string, otherwise: () => CdpParams | undefined): CdpParams {
    return this.#answer(expression) ?? otherwise() ?? {};
  }

  #answer(expression: string): CdpParams | undefined {
    if (expression.includes('chrome.windows.create')) {
      this.#events.push('window create');
      this.#opened = this.#options.createFails !== true;
      return this.#opened ? { result: { type: 'number', value: PRIVATE_ID } } : { exceptionDetails: { text: 'windows.create refused' } };
    }
    if (expression.includes('chrome.windows.remove')) {
      this.#events.push(`window remove ${expression.match(/\d+/)?.[0]}`);
      return {};
    }
    return undefined;
  }

  public listTargets = async (): Promise<TargetInfo[]> => {
    this.#events.push('targets listed');
    const targets: TargetInfo[] = [
      { type: 'page', url: 'chrome-extension://abc/window.html', webSocketDebuggerUrl: NORMAL_SOCKET },
      { type: 'page', url: 'http://127.0.0.1:3000/page' },
    ];
    const added: TargetInfo[] = this.#opened && this.#options.appears !== false ? [{ type: 'page', url: 'chrome-extension://abc/window.html', webSocketDebuggerUrl: PRIVATE_SOCKET }] : [];
    return [...targets, ...added];
  };

  public connect = async (url: string): Promise<CdpConnection> => {
    this.#events.push(`connect ${url}`);
    const polls = { count: 0 };
    const made = fakeCdp((method, params) => {
      if (method !== 'Runtime.evaluate') {
        return {};
      }
      if (this.#options.refuseImport === true && String(params['expression']).includes('import(')) {
        return { result: { type: 'string', value: 'refused: blocked' } };
      }
      return answerLabWindow(params, polls, this.#options.missingPolls ?? 0) ?? {};
    });
    this.sockets.push(made.socket);
    return made.cdp;
  };
}
