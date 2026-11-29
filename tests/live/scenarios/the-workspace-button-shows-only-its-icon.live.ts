import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { applyPref, getPref, SHOW_NAME_PREF } from './compactBar.js';

interface Shown {
  names: number;
  icons: number;
}

async function shown(driver: Driver): Promise<Shown> {
  return driver.evaluate<Shown>(`(() => {
    const visible = (css) => [...document.querySelectorAll(css)].filter((element) => {
      const { width, height } = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return width > 0 && height > 0 && style.display !== 'none' && style.visibility !== 'hidden';
    }).length;
    return { names: visible(${JSON.stringify(driver.selector('workspaceButtonName'))}), icons: visible(${JSON.stringify(driver.selector('workspaceButtonIcon'))}) };
  })()`);
}

const POSITION_PREF = 'vivaldi.tabs.bar.position';
const SETTLE_MS = 3000;
const POLL_MS = 100;

async function settled(driver: Driver, done: (state: Shown) => boolean): Promise<Shown> {
  const deadline = Date.now() + SETTLE_MS;
  for (;;) {
    const state = await shown(driver);
    if (done(state) || Date.now() >= deadline) {
      return state;
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
}

async function requireSideBar(driver: Driver): Promise<void> {
  const position = await getPref<string | undefined>(driver, POSITION_PREF);
  if (position !== 'left' && position !== 'right') {
    throw new Error(`the tab bar is at "${String(position)}": this scenario needs it on the left or the right, where Vivaldi ignores show_name`);
  }
}

const scenario: Scenario = {
  name: 'the workspace button shows only its icon',
  spec: '075',
  run: async (driver) => {
    await requireSideBar(driver);
    await driver.waitForElement(driver.selector('workspaceButton'));
    const original = await getPref<boolean | undefined>(driver, SHOW_NAME_PREF);
    try {
      await applyPref(driver, SHOW_NAME_PREF, true);
      const named = await shown(driver);
      if (named.names === 0 || named.icons === 0) {
        throw new Error(`with show_name true the button shows ${named.names} name and ${named.icons} icon, expected both`);
      }
      await applyPref(driver, SHOW_NAME_PREF, false);
      const iconOnly = await settled(driver, (state) => state.names === 0);
      if (iconOnly.names !== 0) {
        throw new Error('with show_name false the button still shows its name after 3 seconds');
      }
      if (iconOnly.icons === 0) {
        throw new Error('with show_name false the button shows no icon');
      }
      await applyPref(driver, SHOW_NAME_PREF, true);
      const back = await settled(driver, (state) => state.names > 0);
      if (back.names === 0) {
        throw new Error('with show_name true again the button does not show its name');
      }
    } finally {
      await applyPref(driver, SHOW_NAME_PREF, original ?? true);
    }
  },
};

export default scenario;
