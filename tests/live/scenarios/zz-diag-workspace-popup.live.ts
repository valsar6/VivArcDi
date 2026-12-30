import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { Toolbars } from './toolbar.js';

const INSTALL = `(() => {
  window.__probeShows = [];
  window.__probeRestore = [];
  const safe = (value) => {
    try { return JSON.parse(JSON.stringify(value, (k, v) => (typeof v === 'function' ? 'fn:' + (v.name || 'anon') : v))); } catch { return String(value); }
  };
  const wrap = (path, holder, name) => {
    const descriptor = Object.getOwnPropertyDescriptor(holder, name);
    if (!descriptor || typeof descriptor.value !== 'function') return;
    const originalFn = descriptor.value;
    const wrapper = function (...args) {
      window.__probeShows.push({ path, args: JSON.stringify(safe(args).slice(0, 2)).slice(0, 8000), callback: typeof args[1] });
      window.__probeCallback = typeof args[1] === 'function' ? args[1] : null;
      return originalFn.apply(this, args);
    };
    try {
      Object.defineProperty(holder, name, { value: wrapper, configurable: true, writable: true });
      window.__probeRestore.push(() => { try { Object.defineProperty(holder, name, { value: originalFn, configurable: true, writable: true }); } catch {} });
    } catch {}
  };
  wrap('vivaldi.menubarMenu.show', vivaldi.menubarMenu, 'show');
  wrap('vivaldi.contextMenu.show', vivaldi.contextMenu, 'show');
  wrap('vivaldi.bookmarkContextMenu.show', vivaldi.bookmarkContextMenu, 'show');
  return true;
})()`;

const READ = `JSON.stringify({ shows: window.__probeShows || [], dialog: document.querySelector('.dialog-delete-workspace') !== null, popup: document.querySelector('.WorkspacePopup') !== null })`;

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
      await new Promise((resolve) => setTimeout(resolve, 900));
      driver.note(`diag ws probe: ${await driver.evaluate<string>(READ)}`);
      throw new Error('diag menu screenshot');
    } finally {
      await toolbars.write(original);
    }
  },
};

export default scenario;
