import { Logger } from '../core/support/Logger.js';
import { ChartMark } from '../shared/icons/ChartMark.js';
import { PageStarter } from './PageStarter.js';
import type { PageGlobals } from './PageStarter.js';

const nav = document.getElementById('settings-nav');
const main = document.getElementById('settings-main');
document.getElementById('settings-heading')?.prepend(ChartMark.lighthouse(document));

if (nav !== null && main !== null) {
  void new PageStarter(globalThis as unknown as PageGlobals, nav, main, new Logger('VivArcDi:settings')).start();
}
