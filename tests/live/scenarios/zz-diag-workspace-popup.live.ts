import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { Toolbars } from './toolbar.js';

const PROBE = `(async () => {
  const out = {};
  out.listenersBefore = vivaldi.menubarMenu.onAction.hasListeners ? vivaldi.menubarMenu.onAction.hasListeners() : 'no method';
  out.dispatchSource = String(vivaldi.menubarMenu.onAction.dispatch).slice(0, 600);
  await new Promise((resolve) => setTimeout(resolve, 50));
  return JSON.stringify(out);
})()`;

const AFTER = `JSON.stringify({
  listeners: vivaldi.menubarMenu.onAction.hasListeners ? vivaldi.menubarMenu.onAction.hasListeners() : 'no method',
  closeListeners: vivaldi.menubarMenu.onClose.hasListeners ? vivaldi.menubarMenu.onClose.hasListeners() : 'no method',
  dialog: document.querySelector('.dialog-delete-workspace') !== null,
  popup: document.querySelector('.WorkspacePopup') !== null,
})`;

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
    showCalls: around('menubarMenu.show', 1400, 1400, 3),
    actionListener: around('menubarMenu.onAction.addListener', 1200, 1800, 3),
    onOpen: around('.onOpen.addListener', 800, 1200, 3),
    converter: around('function tR(', 200, 1500, 2),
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
      driver.note(`diag ws probe: ${await driver.evaluate<string>(PROBE)}`);
      await driver.rightClick('.WorkspacePopup button.workspace-item-wrapper');
      await new Promise((resolve) => setTimeout(resolve, 800));
      driver.note(`diag ws after right click: ${await driver.evaluate<string>(AFTER)}`);
      driver.note(`diag ws bundle: ${await driver.evaluate<string>(BUNDLE)}`);
      await driver.press('Escape');
      await driver.press('Escape');
    } finally {
      await toolbars.write(original);
    }
  },
};

export default scenario;
