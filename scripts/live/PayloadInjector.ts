import type { CdpConnection } from './cdp/CdpConnection.js';

const LOADER = 'loader.js';
const REPLY_LIMIT = 200;

export interface InjectionOutcome {
  identifier: string | null;
  reload: string;
}

/**
 * Words one injection for the failure detail of a restart.
 *
 * @param outcome What the injection returned.
 * @returns The identifier of the registered script and the reload reply.
 */
export function describeInjection(outcome: InjectionOutcome): string {
  return `script identifier ${JSON.stringify(outcome.identifier)}, reload ${outcome.reload}`;
}

export class PayloadInjector {
  #cdp: CdpConnection;

  /**
   * Loads the served payload into the lab window instead of patching window.html.
   *
   * @param cdp Connection to window.html.
   */
  constructor(cdp: CdpConnection) {
    this.#cdp = cdp;
  }

  /**
   * @param base Base URL of the served payload, ending with a slash.
   * @returns The script that window.html runs before its own scripts on every load.
   */
  public static bootstrap(base: string): string {
    const loader = JSON.stringify(new URL(LOADER, base).href);
    return `import(${loader}).catch((error) => console.error('[VivArcDi] The served payload did not load', String(error)));`;
  }

  /**
   * Lets the lab window load scripts from 127.0.0.1, registers the payload before the page scripts and
   * reloads window.html so it boots as early as an installed payload.
   *
   * @param base Base URL of the served payload, ending with a slash.
   * @returns The identifier the registration returned and the reply of the reload.
   */
  public async inject(base: string): Promise<InjectionOutcome> {
    await this.#cdp.send('Page.enable');
    await this.#cdp.send('Page.setBypassCSP', { enabled: true });
    const registered = await this.#cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: PayloadInjector.bootstrap(base) });
    const reload = await this.#cdp.send('Page.reload');
    const identifier = registered['identifier'];
    return { identifier: typeof identifier === 'string' ? identifier : null, reload: JSON.stringify(reload).slice(0, REPLY_LIMIT) };
  }
}
