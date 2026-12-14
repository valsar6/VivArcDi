import type { Driver, Point } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { FOCUS_POPUP, inPlacement } from './addressPopups.js';
import { TAB_BAR_FIELD } from './addressActions.js';
import { PANEL } from './addressEdit.js';
import { clickOutside } from './popupWindows.js';
import { openSiteInfo } from './siteInfo.js';

type Gesture = 'strip' | 'page';

interface ClearPoint extends Point {
  hit: string;
}

interface State {
  active: string;
  fieldFocused: boolean;
  panel: string;
  panelCount: number;
}

const TAB_BAR_INPUT = `${TAB_BAR_FIELD} input.UrlBar-UrlField`;
const GESTURES: readonly Gesture[] = ['strip', 'page'];
const GONE_MS = 1000;
const SCAN_STEP = 8;
const EDGE = 4;
const INTERACTIVE = '.tab-wrapper, button, input, a, [role="button"]';

const STATE = `(() => {
  const input = document.querySelector(${JSON.stringify(TAB_BAR_INPUT)});
  const panel = document.querySelector(${JSON.stringify(PANEL)});
  const active = document.activeElement;
  const name = (node) => node === null ? 'none' : node.tagName.toLowerCase() + (node.id ? '#' + node.id : '') + (typeof node.className === 'string' && node.className ? '.' + node.className.split(' ').slice(0, 2).join('.') : '');
  return { active: name(active), fieldFocused: active === input, panel: panel === null ? 'absent' : String(panel.getAttribute('data-vivarcdi-popup-state')), panelCount: document.querySelectorAll(${JSON.stringify(PANEL)}).length };
})()`;

function clearPoint(stripCss: string, popupCss: string): string {
  return `(() => {
    const strip = document.querySelector(${JSON.stringify(stripCss)});
    const popup = document.querySelector(${JSON.stringify(popupCss)})?.getBoundingClientRect();
    if (!strip || !popup) return { x: -1, y: -1, hit: 'missing' };
    const box = strip.getBoundingClientRect();
    const clear = (x, y) => x < popup.left - ${EDGE} || x > popup.right + ${EDGE} || y < popup.top - ${EDGE} || y > popup.bottom + ${EDGE};
    for (let y = box.top + ${EDGE}; y <= box.bottom - ${EDGE}; y += ${SCAN_STEP}) {
      for (let x = box.left + ${EDGE}; x <= box.right - ${EDGE}; x += ${SCAN_STEP}) {
        if (!clear(x, y)) continue;
        const hit = document.elementFromPoint(x, y);
        if (!hit || !strip.contains(hit) || hit.closest(${JSON.stringify(INTERACTIVE)})) continue;
        return { x: Math.round(x), y: Math.round(y), hit: hit.tagName.toLowerCase() };
      }
    }
    return { x: -1, y: -1, hit: 'no clear point' };
  })()`;
}

const describe = (state: State): string => `active=${state.active} field=${state.fieldFocused} panel=${state.panel} n=${state.panelCount}`;

async function settle(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 300));
}

async function closeSiteInfo(driver: Driver): Promise<void> {
  await driver.evaluate(FOCUS_POPUP);
  await driver.press('Escape');
  const popup = JSON.stringify(driver.selector('siteInfoPopup'));
  await driver.waitFor(`document.querySelector(${popup}) === null`, GONE_MS).catch(() => undefined);
}

async function attempt(driver: Driver, lines: string[], label: string): Promise<void> {
  try {
    await openSiteInfo(driver);
    lines.push(`${label} opened`);
  } catch (error) {
    const state = await driver.evaluate<State>(STATE);
    lines.push(`${label} FAILED (${describe(state)}) ${error instanceof Error ? error.message.slice(0, 80) : ''}`);
    return;
  }
  await closeSiteInfo(driver);
}

async function topCycle(driver: Driver, gesture: Gesture): Promise<void> {
  await openSiteInfo(driver);
  await closeSiteInfo(driver);
  await openSiteInfo(driver);
  if (gesture === 'page') {
    await clickOutside(driver, 'page');
  } else {
    const point = await driver.evaluate<ClearPoint>(clearPoint(driver.selector('tabStrip'), driver.selector('siteInfoPopup')));
    if (point.x > 0) await driver.clickAt({ x: point.x, y: point.y });
  }
  const popup = JSON.stringify(driver.selector('siteInfoPopup'));
  await driver.waitFor(`document.querySelector(${popup}) === null`, GONE_MS).catch(() => undefined);
}

async function bottomCycle(driver: Driver, lines: string[], gesture: Gesture): Promise<void> {
  const before = await driver.evaluate<State>(STATE);
  lines.push(`${gesture} bottom before=${describe(before)}`);
  await attempt(driver, lines, `${gesture} bottom first`);
  await settle();
  const between = await driver.evaluate<State>(STATE);
  lines.push(`${gesture} bottom between=${describe(between)}`);
  await attempt(driver, lines, `${gesture} bottom second`);
  await driver.evaluate(`document.querySelector(${JSON.stringify(TAB_BAR_INPUT)})?.blur()`);
  await settle();
  await attempt(driver, lines, `${gesture} bottom after-blur`);
}

const scenario: Scenario = {
  name: 'probe: 581 bottom reopen',
  spec: '080',
  run: async (driver) => {
    const lines: string[] = [];
    await withAddressInTabBar(driver, async () => {
      for (const gesture of GESTURES) {
        await inPlacement(driver, 'top', async () => {
          await topCycle(driver, gesture);
        });
        await inPlacement(driver, 'bottom', async () => {
          await bottomCycle(driver, lines, gesture);
        });
      }
    });
    throw new Error(`PROBE581B ${lines.join('  ====  ')}`);
  },
};

export default scenario;
