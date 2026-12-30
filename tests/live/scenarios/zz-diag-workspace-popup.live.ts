import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { Toolbars } from './toolbar.js';

const BUNDLE = `(async () => {
  const text = await (await fetch('chrome-extension://mpognobbkildjkofajifpdfhcoklimli/bundle.js')).text();
  const around = (needle, before, after, limit) => {
    const found = [];
    let from = 0;
    while (found.length < limit) {
      const at = text.indexOf(needle, from);
      if (at < 0) break;
      found.push(text.slice(Math.max(0, at - before), at + after));
      from = at + needle.length;
    }
    return found;
  };
  return JSON.stringify({
    optionFn: around('getOptionFunction(', 2500, 2500, 2),
    requestNamed: around('requestNamedMenu(', 500, 800, 4),
    namedState: around('isNamedMenuAvailable', 1500, 2500, 2),
  });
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
      await driver.click(driver.selector('workspaceMenuButton'));
      await driver.waitForElement(driver.selector('workspacePopup'));
      driver.note(`diag ws bundle: ${await driver.evaluate<string>(BUNDLE)}`);
      await driver.press('Escape');
    } finally {
      await toolbars.write(original);
    }
  },
};

export default scenario;
