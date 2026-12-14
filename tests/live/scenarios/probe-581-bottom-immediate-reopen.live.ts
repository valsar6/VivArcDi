import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { TAB_BAR_FIELD, withAddressInTabBar } from './addressActions.js';
import { inPlacement } from './addressPopups.js';
import { PANEL } from './addressEdit.js';
import { closeAndWatch } from './popupGone.js';
import { openSiteInfo } from './siteInfo.js';

interface State {
  active: string;
  panel: string;
  events: number;
}

const INPUT = `${TAB_BAR_FIELD} input.UrlBar-UrlField`;
const STEP_MS = 150;
const RETRY_MS = 300;

const STATE = `(() => {
  const input = document.querySelector(${JSON.stringify(INPUT)});
  const panel = document.querySelector(${JSON.stringify(PANEL)});
  const active = document.activeElement;
  const name = (node) => node === null ? 'none' : node.tagName.toLowerCase() + (typeof node.className === 'string' && node.className ? '.' + node.className.split(' ').slice(0, 1).join('.') : '');
  return { active: (active === input ? 'input' : name(active)), panel: panel === null ? 'absent' : String(panel.getAttribute('data-vivarcdi-popup-state')), events: Number(globalThis.__probeFocusCount ?? 0) };
})()`;

const COUNT = `(() => {
  globalThis.__probeFocusCount = 0;
  document.addEventListener('focusin', () => { globalThis.__probeFocusCount += 1; }, true);
  return true;
})()`;

const read = (driver: Driver): Promise<State> => driver.evaluate<State>(STATE);
const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const show = (state: State): string => `${state.active}/${state.panel}/${state.events}`;
const FOCUS = `document.querySelector(${JSON.stringify(INPUT)})?.focus()`;
const BLUR = '(document.activeElement instanceof HTMLElement ? document.activeElement : null)?.blur()';

const scenario: Scenario = {
  name: 'probe: 581 bottom immediate reopen',
  spec: '080',
  run: async (driver) => {
    const lines: string[] = [];
    await withAddressInTabBar(driver, async () => {
      await inPlacement(driver, 'bottom', async () => {
        await openSiteInfo(driver);
        await closeAndWatch(driver, { what: 'site info', popupCss: driver.selector('siteInfoPopup') }, 'Escape');
        lines.push(`after close ${show(await read(driver))}`);
        await driver.evaluate(COUNT);
        await driver.evaluate(FOCUS);
        await pause(STEP_MS);
        lines.push(`after focus ${show(await read(driver))}`);
        await driver.evaluate(BLUR);
        await pause(RETRY_MS);
        lines.push(`after blur ${show(await read(driver))}`);
        await driver.evaluate(FOCUS);
        await pause(RETRY_MS);
        lines.push(`after refocus ${show(await read(driver))}`);
      });
    });
    throw new Error(`PROBE581I ${lines.join(' | ')}`);
  },
};

export default scenario;
