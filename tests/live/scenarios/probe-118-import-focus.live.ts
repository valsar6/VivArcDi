import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import imported from './an-imported-arc-space-shows-its-folders-and-favorites.live.js';
import { MADE_UP_FILE } from './arcImport.js';
import { WORKSPACE_NAMES } from './seededWorkspace.js';
import { SETTINGS_PATH, pressSettingsShortcut, readSettingsPage, waitForSettingsContent, waitForSettingsTab } from './settingsPage.js';
import type { PageTab } from './settingsPage.js';

const SPACES = ['Arc A', 'Arc B', 'Arc C'];
const ROUNDS = 25;

const file = JSON.parse(MADE_UP_FILE) as { sidebar: { containers: Array<{ spaces: object[] }> } };
const container = file.sidebar.containers[0];
if (container !== undefined) {
  container.spaces = SPACES.map((title) => ({ ...container.spaces[0], id: title, title }));
}

const CHOOSE = `(() => {
  const input = document.querySelector('#import-from-arc input[type="file"]');
  const transfer = new DataTransfer();
  transfer.items.add(new File([${quoteForJavaScriptSource(JSON.stringify(file))}], 'StorableSidebar.json', { type: 'application/json' }));
  input.files = transfer.files;
  input.dispatchEvent(new Event('change'));
  return true;
})()`;
const MARK = `(() => {
  const button = [...document.querySelectorAll('#import-from-arc button')].find((candidate) => candidate.textContent === 'Import');
  button?.setAttribute('data-lab-import', '');
  button?.scrollIntoView({ block: 'center' });
  return button !== undefined;
})()`;
const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

async function state(driver: Driver, tab: PageTab, label: string): Promise<string[]> {
  const window = await driver.evaluate<object>(`({ hasFocus: document.hasFocus(), active: document.activeElement?.tagName, cls: String(document.activeElement?.className).slice(0, 60),
    button: document.querySelector(${quoteForJavaScriptSource(driver.selector('workspaceMenuButton'))}) !== null, popup: document.querySelector(${quoteForJavaScriptSource(driver.selector('workspacePopup'))}) !== null,
    palette: document.querySelector('#browser').getAttribute('data-vivarcdi-palette') })`);
  const names = await driver.evaluate<string[]>(WORKSPACE_NAMES);
  const page = await readSettingsPage<string>(driver, tab, `document.hasFocus() + ' ' + [...document.querySelectorAll('#import-from-arc [role=status], #import-from-arc [role=alert]')].map((line) => line.textContent).join(' | ')`).catch(() => 'no page');
  const shown = await driver.evaluate<string>(`chrome.tabs.query({ active: true, currentWindow: true }).then(([one]) => one?.url ?? '')`);
  console.log(`PROBE118 ${label} ${JSON.stringify({ window, names, page, shown })}`);
  return names;
}

async function follow(driver: Driver, tab: PageTab, label: string): Promise<boolean> {
  for (let round = 0; round < ROUNDS; round += 1) {
    const names = await state(driver, tab, `${label} ${round}`);
    if (SPACES.every((name) => names.includes(name))) {
      return true;
    }
    await pause(1000);
  }
  return false;
}

const scenario: Scenario = {
  name: 'probe 118 import focus',
  spec: '118',
  run: async (driver, control) => {
    await imported.run(driver, control).then(() => console.log('PROBE118 scenario passed'), (error: unknown) => console.log(`PROBE118 scenario failed: ${String(error)}`));
    await pressSettingsShortcut(driver);
    const tab = await waitForSettingsTab(driver);
    await waitForSettingsContent(driver, tab);
    await state(driver, tab, 'opened');
    await readSettingsPage(driver, tab, CHOOSE);
    await pause(500);
    console.log(`PROBE118 marked ${String(await readSettingsPage(driver, tab, MARK))}`);
    await driver.clickInTab(SETTINGS_PATH, '[data-lab-import]').catch((error: unknown) => console.log(`PROBE118 click ${String(error)}`));
    console.log(`PROBE118 all created ${String(await follow(driver, tab, 'clicked'))}`);
    await pause(4000);
    await state(driver, tab, 'result');
    const colors = `chrome.storage.local.get('vivarcdi.spaceColors').then((found) => found['vivarcdi.spaceColors'] ?? null)`;
    console.log(`PROBE118 colors ${String(await driver.evaluate<string | null>(colors))}`);
    const undo = `(() => { const button = [...document.querySelectorAll('#import-from-arc button')].find((one) => one.textContent === 'Undo'); button?.click(); return button !== undefined; })()`;
    console.log(`PROBE118 undo ${String(await readSettingsPage(driver, tab, undo))}`);
    await pause(4000);
    await state(driver, tab, 'undone');
  },
};

export default scenario;
