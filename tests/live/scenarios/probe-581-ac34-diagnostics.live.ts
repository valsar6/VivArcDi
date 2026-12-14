import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { TAB_BAR_FIELD, withAddressInTabBar } from './addressActions.js';
import { inPlacement } from './addressPopups.js';
import type { Placement } from './addressPopups.js';
import { PANEL } from './addressEdit.js';
import { CLOSINGS, expectGoneWithin } from './popupGone.js';
import type { Target } from './popupGone.js';
import { popupsIn } from './siteInfo.js';

interface State {
  active: string;
  fieldFocused: boolean;
  panel: string;
  panelCount: number;
  popupCount: number;
}

type Open = (driver: Driver) => Promise<void>;

const BARS: Placement[] = ['left', 'right', 'compact', 'top', 'bottom'];
const WATCHED: Placement[] = ['top', 'bottom'];
const TAB_BAR_INPUT = `${TAB_BAR_FIELD} input.UrlBar-UrlField`;
const SETTLE_MS = 300;

const STATE = `(() => {
  const input = document.querySelector(${JSON.stringify(TAB_BAR_INPUT)});
  const panel = document.querySelector(${JSON.stringify(PANEL)});
  const active = document.activeElement;
  const name = (node) => node === null ? 'none' : node.tagName.toLowerCase() + (node.id ? '#' + node.id : '') + (typeof node.className === 'string' && node.className ? '.' + node.className.split(' ').slice(0, 2).join('.') : '');
  return { active: name(active), fieldFocused: active === input, panel: panel === null ? 'absent' : String(panel.getAttribute('data-vivarcdi-popup-state')), panelCount: document.querySelectorAll(${JSON.stringify(PANEL)}).length, popupCount: document.querySelectorAll('.SiteInfo.button-popup').length };
})()`;

const BLUR = '(document.activeElement instanceof HTMLElement ? document.activeElement : null)?.blur()';

const describe = (state: State): string => `active=${state.active} field=${state.fieldFocused} panel=${state.panel} p=${state.panelCount}/${state.popupCount}`;

function targetOf(driver: Driver, name: string): Target {
  return { what: name, popupCss: driver.selector(name === 'site info' ? 'siteInfoPopup' : 'bookmarkPopup') };
}

function stuck(error: unknown): string {
  return error instanceof Error ? error.message.slice(0, 100) : String(error);
}

async function retryAfterBlur(driver: Driver, open: Open): Promise<string> {
  await driver.evaluate(BLUR);
  await new Promise((resolve) => setTimeout(resolve, SETTLE_MS));
  try {
    await open(driver);
    return 'retry-after-blur opened';
  } catch {
    return 'retry-after-blur still failed';
  }
}

interface Report {
  placement: Placement;
  label: string;
  lines: string[];
}

async function openWithDiagnostics(driver: Driver, open: Open, report: Report): Promise<void> {
  const { placement, label, lines } = report;
  if (WATCHED.includes(placement)) {
    lines.push(`${label} before=${describe(await driver.evaluate<State>(STATE))}`);
  }
  try {
    await open(driver);
    return;
  } catch (error) {
    const state = await driver.evaluate<State>(STATE);
    const retried = await retryAfterBlur(driver, open);
    throw new Error(`${label} FAILED ${describe(state)} ${retried} ${stuck(error)}`, { cause: error });
  }
}

const scenario: Scenario = {
  name: 'probe: 581 ac34 diagnostics',
  spec: '080',
  run: async (driver) => {
    const lines: string[] = [];
    try {
      await withAddressInTabBar(driver, async () => {
        for (const placement of BARS) {
          await inPlacement(driver, placement, async () => {
            for (const [name, open] of popupsIn(placement)) {
              for (const closing of CLOSINGS) {
                const label = `${placement} ${name} ${closing}`;
                await openWithDiagnostics(driver, open, { placement, label, lines });
                await expectGoneWithin(driver, targetOf(driver, name), closing);
              }
            }
          });
        }
      });
    } catch (error) {
      throw new Error(`PROBE581D ${lines.join('  ====  ')} >> ${stuck(error)}`, { cause: error });
    }
    throw new Error(`PROBE581D ${lines.join('  ====  ')}`);
  },
};

export default scenario;
