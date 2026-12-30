import { STOCK_RELOAD_SOURCE } from './scenarios/StockReload.js';
import type { CdpConnection } from './cdp/CdpConnection.js';

const DEPLOYED_LOADER = 'vivarcdi/loader.js';

export class PayloadInjector {
  #cdp: CdpConnection;

  /**
   * Starts the deployed payload in the lab window instead of patching window.html.
   *
   * @param cdp Connection to window.html.
   */
  constructor(cdp: CdpConnection) {
    this.#cdp = cdp;
  }

  /**
   * Starts the payload in a window.html that has already built its interface, with no reload: a CDP reload of
   * such a window sometimes leaves it empty. It imports the copy deployed at the origin of window.html, as the
   * installed patch does, on the first launch and after a restart (spec 112 Q-6 (b), spec 114).
   *
   * @throws {Error} When the window refuses the import of the loader.
   */
  public async start(): Promise<void> {
    await this.#cdp.send('Page.enable');
    await this.#cdp.send('Runtime.evaluate', {
      expression: `(${STOCK_RELOAD_SOURCE}).then((text) => { window.stockReload = text; }, (error) => { window.stockReload = 'error ' + error; })`,
      awaitPromise: true,
      returnByValue: true,
    });
    const loader = `new URL(${JSON.stringify(DEPLOYED_LOADER)}, location.href).href`;
    const reply = await this.#cdp.send('Runtime.evaluate', {
      expression: `import(${loader}).then(() => 'loaded', (error) => 'refused: ' + String(error))`,
      awaitPromise: true,
      returnByValue: true,
    });
    const outcome = String((reply['result'] as { value?: unknown } | undefined)?.value);
    if (outcome !== 'loaded') {
      throw new Error(`the payload import was refused: ${outcome.replace(/^refused: /, '')}`);
    }
  }
}
