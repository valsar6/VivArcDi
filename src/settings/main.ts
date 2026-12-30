import { Logger } from '../core/support/Logger.js';
import { ChartMark } from '../shared/icons/ChartMark.js';
import { PageLook } from './look/PageLook.js';
import { HashAddress } from './PageAddress.js';
import { PageStarter } from './PageStarter.js';
import type { PageGlobals } from './PageStarter.js';

const nav = document.getElementById('settings-nav');
const main = document.getElementById('settings-main');
const search = document.getElementById('settings-search');
document.getElementById('settings-heading')?.prepend(ChartMark.lighthouse(document));

if (nav !== null && main !== null && search !== null) {
  const logger = new Logger('VivArcDi:settings');
  const look = new PageLook({
    root: document.documentElement,
    prefersDark: (): boolean => matchMedia('(prefers-color-scheme: dark)').matches,
    logger: logger.child('look'),
  });
  void new PageStarter(globalThis as unknown as PageGlobals, { nav, main, search, address: new HashAddress(window) }, look, logger).start();
}
