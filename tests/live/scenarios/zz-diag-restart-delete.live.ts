import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import { Toolbars } from './toolbar.js';

const NAMES = `new Promise((resolve) => vivaldi.prefs.get('vivaldi.workspaces.list', (result) => resolve((result.value ?? result ?? []).map((entry) => entry.name))))`;

const FAKE_DELETE = `(name) => new Promise((resolve) => vivaldi.prefs.get('vivaldi.workspaces.list', (result) => {
  const list = result.value ?? result ?? [];
  const kept = list.filter((entry) => entry.name !== name);
  vivaldi.prefs.set({ path: 'vivaldi.workspaces.list', value: kept });
  resolve(kept.map((entry) => entry.name));
}))`;

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

async function createWorkspace(driver: Driver, original: { before: string[]; after: string[] }, name: string): Promise<void> {
  const tools = new Toolbars(driver);
  await tools.ready();
  const before = original.before.includes('WorkspaceButton') ? original.before : ['WorkspaceButton', ...original.before];
  await tools.write({ before, after: original.after });
  await driver.waitForElement(driver.selector('workspaceMenuButton'));
  await driver.click(driver.selector('workspaceMenuButton'));
  await driver.waitForElement(driver.selector('workspacePopup'));
  await driver.click(driver.selector('workspaceCreate'));
  await driver.waitForElement(driver.selector('workspaceTitle'));
  await driver.evaluate(`(() => {
    const input = document.querySelector(${quoteForJavaScriptSource(driver.selector('workspaceTitle'))});
    input.value = ${quoteForJavaScriptSource(name)};
    input.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  })()`);
  await driver.click(driver.selector('workspaceSave'));
  await driver.waitFor(`${NAMES}.then((names) => names.includes(${quoteForJavaScriptSource(name)}))`, 10_000).catch(() => undefined);
  await driver.press('Escape');
  await tools.write(original);
}

const scenario: Scenario = {
  name: 'diag restart delete',
  spec: 'diag',
  run: async (driver, lab) => {
    const tools = new Toolbars(driver);
    await tools.ready();
    const original = await tools.read();
    let current: Driver = driver;
    try {
      current.note(`diag restart before: ${JSON.stringify(await current.evaluate(NAMES))}`);
      const left = await current.evaluate<string[]>(`(${FAKE_DELETE})('Lab Two')`);
      current.note(`diag restart fake-deleted: ${JSON.stringify(left)}`);
      await wait(500);
      current.note(`diag restart unlisted: ${JSON.stringify(await current.evaluate(NAMES))}`);
      current = await lab.restart();
      current.note(`diag restart after restart: ${JSON.stringify(await current.evaluate(NAMES))}`);
      await createWorkspace(current, original, 'Lab Four');
      current.note(`diag restart after create: ${JSON.stringify(await current.evaluate(NAMES))}`);
      current.note(`diag restart utilities: ${JSON.stringify(await current.evaluate<string[]>(`Object.keys(vivaldi.utilities)`))}`);
    } finally {
      await tools.write(original).catch(() => undefined);
    }
  },
};

export default scenario;
