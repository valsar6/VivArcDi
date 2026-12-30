import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { Toolbars } from './toolbar.js';

const PROBE = `(async () => {
  const out = {};
  window.__probeRejections = [];
  window.addEventListener('unhandledrejection', (event) => window.__probeRejections.push(String((event.reason && event.reason.stack) || event.reason)));
  const row = document.querySelector('.WorkspacePopup button.workspace-item-wrapper');
  if (row) {
    const key = Object.keys(row).find((k) => k.startsWith('__reactFiber$'));
    const handler = row[key] && row[key].memoizedProps.onContextMenu;
    const box = row.getBoundingClientRect();
    const event = { persist() {}, preventDefault() {}, stopPropagation() {}, isDefaultPrevented() { return false; }, isPropagationStopped() { return false; }, currentTarget: row, target: row, button: 2, buttons: 2, clientX: box.x + box.width / 2, clientY: box.y + box.height / 2, nativeEvent: { button: 2, buttons: 2, clientX: box.x + box.width / 2, clientY: box.y + box.height / 2 }, shiftKey: false, ctrlKey: false, altKey: false, metaKey: false };
    try { if (typeof handler === 'function') handler(event); } catch (error) { out.handlerError = String(error); }
    await new Promise((resolve) => setTimeout(resolve, 1200));
  }
  out.rejections = window.__probeRejections;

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
  out.menubarMenu = around('menubarMenu', 200, 300, 8);
  out.showDelete = around('MAIN_SHOW_DELETE_WORKSPACE', 500, 700, 3);
  out.namedMenu = around('getNamedMenu(', 300, 900, 4);
  return JSON.stringify(out);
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
      const probe = await driver.evaluate<string>(PROBE);
      driver.note(`diag ws probe: ${probe}`);
      await driver.press('Escape');
      await driver.waitFor(`!document.querySelector(${JSON.stringify(driver.selector('workspacePopup'))})`, 1000).catch(() => undefined);
    } finally {
      await toolbars.write(original);
    }
  },
};

export default scenario;
