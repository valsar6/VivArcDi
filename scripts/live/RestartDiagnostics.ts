import type { CdpConnection } from './cdp/CdpConnection.js';
import type { TargetLister } from './cdp/WindowTarget.js';
import type { ConsoleLog } from './ConsoleLog.js';

function unreadable(error: unknown): string {
  return `unreadable (${error instanceof Error ? error.message : String(error)})`;
}

/**
 * Words the debugging targets of the lab Vivaldi: their type and address, never their socket.
 *
 * @param list Lists the targets.
 * @param endpoint Base URL of the debugging endpoint.
 * @returns A JSON list of `{type, url}`, or why it could not be read.
 */
export async function describeTargets(list: TargetLister, endpoint: string): Promise<string> {
  return list(endpoint)
    .then((targets) => JSON.stringify(targets.map(({ type, url }) => ({ type, url }))))
    .catch(unreadable);
}

/**
 * Words what the new window of a restart showed, to append to the message of a failed stage.
 *
 * @param cdp The connection to the new window.
 * @param console The console of the new window, kept with every line.
 * @param attached The targets as they were at attach.
 * @param targets Reads the targets now.
 * @returns Lines that start with a line break: page state, targets and the last console lines.
 */
export async function describeNewWindow(cdp: CdpConnection, console: ConsoleLog, attached: string, targets: () => Promise<string>): Promise<string> {
  const page = await cdp
    .send('Runtime.evaluate', { expression: 'JSON.stringify({ url: location.href, readyState: document.readyState })', returnByValue: true })
    .then((reply) => {
      const value = (reply['result'] as { value?: unknown } | undefined)?.value;
      return typeof value === 'string' ? value : 'unreadable';
    })
    .catch(unreadable);
  const lines = console.diagnostics();
  return ['', `new window page: ${page}`, `targets at attach: ${attached}`, `targets at failure: ${await targets()}`, `new window console (${lines.length} lines):`, ...lines].join('\n');
}
