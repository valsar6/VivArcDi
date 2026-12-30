import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { Toolbars } from './toolbar.js';

const BUNDLE = `(async () => {
  const text = await (await fetch('chrome-extension://mpognobbkildjkofajifpdfhcoklimli/bundle.js')).text();
  const found = [];
  let from = 0;
  while (found.length < 12) {
    const at = text.indexOf('workspacelist', from);
    if (at < 0) break;
    found.push(text.slice(Math.max(0, at - 500), at + 400));
    from = at + 14;
  }
  const requestAt = text.indexOf('requestNamedMenu("workspacelist")');
  return JSON.stringify({ count: found.length, found, requestAt });
})()`;

const scenario: Scenario = {
  name: 'diag workspace popup',
  spec: 'diag',
  run: async (driver) => {
    const toolbars = new Toolbars(driver);
    await toolbars.ready();
    const original = await toolbars.read();
    try {
      const before = original.before.includes('WorkspaceButton') ? original.before : ['WorkspaceButton', ...original.before];
      await toolbars.write({ before, after: original.after });
      await driver.waitForElement(driver.selector('workspaceMenuButton'));
      driver.note(`diag ws bundle: ${await driver.evaluate<string>(BUNDLE)}`);
    } finally {
      await toolbars.write(original);
    }
  },
};

export default scenario;
