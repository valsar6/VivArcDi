import type { CdpConnection } from './cdp/CdpConnection.js';
import type { TargetLister } from './cdp/WindowTarget.js';
import type { ConsoleLog } from './ConsoleLog.js';
import { readMarkers } from './MarkerProbe.js';
import { probeWindow } from './WindowProbe.js';

const PAGE_PROBE = `JSON.stringify({
  url: location.href,
  readyState: document.readyState,
  scripts: document.scripts.length,
  timeOrigin: performance.timeOrigin,
  navigation: performance.getEntriesByType('navigation')[0]?.type ?? null,
  rootAttributes: Array.from(document.documentElement.attributes).map((attribute) => attribute.name).filter((name) => /vivarcdi/i.test(name)),
  marked: document.querySelectorAll('[id*="vivarcdi" i], [class*="vivarcdi" i], [data-vivarcdi]').length,
  globals: Object.keys(globalThis).filter((name) => /vivarcdi/i.test(name)).slice(0, 10),
})`;

export interface KnownState {
  attached: string;
  targets: () => Promise<string>;
  injections: string[];
  baseline: string;
  baselineMarkers: string;
  watch: string[];
}

function unreadable(error: unknown): string {
  return `unreadable (${error instanceof Error ? error.message : String(error)})`;
}

/**
 * Reads the first launch once its active line has appeared.
 *
 * @param cdp The connection to the window.
 * @returns The compact page state and the markers of the lab bootstrap.
 */
export async function probeBaseline(cdp: CdpConnection): Promise<[string, string]> {
  return [await probeWindow(cdp), await readMarkers(cdp)];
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
 * @param known What the restart knows: the targets at attach, a reader of the targets now, and what each injection returned.
 * @returns Lines that start with a line break: page state, targets and the last console lines.
 */
export async function describeNewWindow(cdp: CdpConnection, console: ConsoleLog, known: KnownState): Promise<string> {
  const page = await cdp
    .send('Runtime.evaluate', { expression: PAGE_PROBE, returnByValue: true })
    .then((reply) => {
      const value = (reply['result'] as { value?: unknown } | undefined)?.value;
      return typeof value === 'string' ? value : 'unreadable';
    })
    .catch(unreadable);
  const lines = console.diagnostics();
  return ['', `new window page: ${page}`, ...known.injections.map((text, index) => `injection ${index + 1}: ${text}`), `targets at attach: ${known.attached}`, `targets at failure: ${await known.targets()}`, `baseline: ${known.baseline}`, `baseline markers: ${known.baselineMarkers}`, ...known.watch, `markers at failure: ${await readMarkers(cdp)}`, `new window console (${lines.length} lines):`, ...lines].join('\n');
}
