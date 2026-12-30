import type { TabTargets } from '../Driver.js';
import { CdpConnection } from './CdpConnection.js';
import { listTargets } from './WindowTarget.js';
import type { TargetLister } from './WindowTarget.js';

const withoutFragment = (url: string): string => url.replace(/#.*$/, '');

/**
 * Finds the debugging target of a page tab by the end of its address, with or without what follows `#`.
 *
 * @param endpoint Base URL of the debugging endpoint.
 * @param list Lists the targets; a fake in tests.
 * @param open Opens a connection to a socket URL; the real one by default.
 * @returns The lookup a `Driver` uses to act inside a tab.
 */
export function pageTabs(
  endpoint: string,
  list: TargetLister = listTargets,
  open: (url: string) => Promise<CdpConnection> = (url) => CdpConnection.connect(url),
): TabTargets {
  return {
    connect: async (urlSuffix): Promise<CdpConnection> => {
      const targets = await list(endpoint);
      const found = targets.find((target) => target.type === 'page' && [target.url, withoutFragment(target.url)].some((url) => url.endsWith(urlSuffix)) && target.webSocketDebuggerUrl);
      if (found?.webSocketDebuggerUrl === undefined) {
        throw new Error(`No tab target ends in ${urlSuffix}; the targets are ${JSON.stringify(targets.map((target) => target.url))}`);
      }
      return open(found.webSocketDebuggerUrl);
    },
  };
}
