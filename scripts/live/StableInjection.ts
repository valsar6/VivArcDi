import { setTimeout as sleep } from 'node:timers/promises';
import type { CdpConnection, CdpParams } from './cdp/CdpConnection.js';

export interface StableWait {
  pollMs: number;
  polls: number;
  budgetMs: number;
}

/**
 * How long a restarted window must show `#browser` before the payload is loaded into it: 6 polls of 500 ms, within 20 s.
 */
export const STABLE_WAIT: StableWait = { pollMs: 500, polls: 6, budgetMs: 20_000 };

/**
 * The expression that tells whether the window.html UI is present.
 */
export const BROWSER_PRESENT = "document.querySelector('#browser') !== null";

const REPLY_LIMIT = 200;

function evaluation(base: string): string {
  return `import(${JSON.stringify(new URL('loader.js', base).href)}).then(() => 'loaded')`;
}

async function present(cdp: CdpConnection): Promise<boolean> {
  const reply = await cdp.send('Runtime.evaluate', { expression: BROWSER_PRESENT, returnByValue: true }).catch((): CdpParams => ({}));
  return (reply['result'] as { value?: unknown } | undefined)?.value === true;
}

async function settle(cdp: CdpConnection, wait: StableWait): Promise<number | null> {
  const deadline = Date.now() + wait.budgetMs;
  let stable = 0;
  do {
    if (cdp.failure !== null) {
      throw cdp.failure;
    }
    stable = (await present(cdp)) ? stable + 1 : 0;
    if (stable >= wait.polls) {
      return stable;
    }
    await sleep(wait.pollMs);
  } while (Date.now() < deadline);
  return null;
}

async function load(cdp: CdpConnection, base: string): Promise<{ reply: CdpParams; text: string }> {
  const reply = await cdp.send('Runtime.evaluate', { expression: evaluation(base), awaitPromise: true, returnByValue: true }).catch((error: unknown): CdpParams => ({ failure: error instanceof Error ? error.message : String(error) }));
  return { reply, text: JSON.stringify(reply).slice(0, REPLY_LIMIT) };
}

function failureOf(reply: CdpParams, text: string): string | null {
  const details = reply['exceptionDetails'] as { text?: string; exception?: { description?: string } } | undefined;
  if (details !== undefined) {
    return details.exception?.description ?? details.text ?? text;
  }
  return typeof reply['failure'] === 'string' ? reply['failure'] : null;
}

/**
 * Loads the served payload into the current document of a restarted window, without a reload, once `#browser` is stable.
 *
 * @param cdp Connection to window.html.
 * @param base Base URL of the served payload, ending with a slash.
 * @param record Receives a line for the failure detail: the stable wait and the evaluate result or exception.
 * @param wait The poll interval, the polls in a row and the budget.
 * @throws {Error} `stable UI not seen`, or `evaluate failed: <text>`.
 */
export async function injectWhenStable(cdp: CdpConnection, base: string, record: (text: string) => void, wait: StableWait = STABLE_WAIT): Promise<void> {
  if ((await settle(cdp, wait)) === null) {
    record(`no reload: #browser not present in ${wait.polls} polls in a row within ${wait.budgetMs} ms`);
    throw new Error('stable UI not seen');
  }
  await cdp.send('Page.enable');
  await cdp.send('Page.setBypassCSP', { enabled: true });
  const { reply, text } = await load(cdp, base);
  record(`no reload: evaluate reply ${text}`);
  const failed = failureOf(reply, text);
  if (failed !== null) {
    throw new Error(`evaluate failed: ${failed}`);
  }
}
