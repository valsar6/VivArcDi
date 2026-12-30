import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { Toolbars } from './toolbar.js';

const INSTALL = `(() => {
  window.__probeShows = [];
  window.__hits = [];
  window.__probeRestore = [];
  const safe = (value) => {
    try { return JSON.parse(JSON.stringify(value, (k, v) => (typeof v === 'function' ? 'fn:' + (v.name || 'anon') : v))); } catch { return String(value); }
  };
  const api = vivaldi.contextMenu;
  const original = api.show;
  const wrapper = function (...args) {
    window.__probeShows.push({ params: JSON.parse(JSON.stringify(safe(args[0]))), callback: typeof args[1] });
    return original.apply(this, args);
  };
  Object.defineProperty(api, 'show', { value: wrapper, configurable: true, writable: true });
  window.__probeRestore.push(() => { try { Object.defineProperty(api, 'show', { value: original, configurable: true, writable: true }); } catch {} });
  window.__probeRejections = [];
  window.addEventListener('unhandledrejection', (event) => window.__probeRejections.push(String((event.reason && event.reason.stack) || event.reason)));
  const row = document.querySelector('.WorkspacePopup button.workspace-item-wrapper');
  const key = Object.keys(row).find((k) => k.startsWith('__reactFiber$'));
  const props = row[key].memoizedProps;
  const originalHandler = props.onContextMenu;
  try {
    props.onContextMenu = function (...args) {
      window.__hits.push('props-handler');
      return originalHandler.apply(this, args);
    };
  } catch (error) { window.__hits.push('patch-error:' + String(error)); }
  return true;
})()`;

const TRIGGER_SYNTHETIC = `(() => {
  const row = document.querySelector('.WorkspacePopup button.workspace-item-wrapper');
  const box = row.getBoundingClientRect();
  row.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, buttons: 2, clientX: box.x + box.width / 2, clientY: box.y + box.height / 2 }));
  return true;
})()`;

const READ = `JSON.stringify({
  hits: window.__hits,
  shows: window.__probeShows,
  listeners: vivaldi.menubarMenu.onAction.hasListeners ? vivaldi.menubarMenu.onAction.hasListeners() : 'n/a',
  rejections: window.__probeRejections,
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
    namedMenuDef: around('getNamedMenu(e,t', 500, 1500, 4),
    namedMenuAll: around('getNamedMenu(', 100, 400, 14),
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
      await driver.evaluate(INSTALL);
      await driver.rightClick('.WorkspacePopup button.workspace-item-wrapper');
      await new Promise((resolve) => setTimeout(resolve, 600));
      driver.note(`diag ws after right: ${await driver.evaluate<string>(READ)}`);
      await driver.evaluate(TRIGGER_SYNTHETIC);
      await new Promise((resolve) => setTimeout(resolve, 2000));
      driver.note(`diag ws after synthetic: ${await driver.evaluate<string>(READ)}`);
      driver.note(`diag ws bundle: ${await driver.evaluate<string>(BUNDLE)}`);
      await driver.press('Escape');
      await driver.press('Escape');
    } finally {
      await toolbars.write(original);
    }
  },
};

export default scenario;
