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
      found.push({ at, text: text.slice(Math.max(0, at - before), at + after) });
      from = at + needle.length;
    }
    return found;
  };
  return JSON.stringify({
    namedAll: around('getNamedMenu', 60, 160, 30).map((entry) => entry.at + ' :: ' + entry.text.slice(60, 160)),
    optionAll: around('getOptionFunction', 120, 150, 16).map((entry) => entry.at + ' :: ' + entry.text.slice(120, 270)),
    broadcast: around('broadcastMessage(', 300, 300, 6),
    deleteAction: around('MAIN_SHOW_DELETE_WORKSPACE', 6000, 1200, 1),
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
      driver.note(`diag ws bundle: ${await driver.evaluate<string>(BUNDLE)}`);
    } finally {
      await toolbars.write(original);
    }
  },
};

export default scenario;
