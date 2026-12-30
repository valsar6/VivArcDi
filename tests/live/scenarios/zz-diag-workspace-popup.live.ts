import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { Toolbars } from './toolbar.js';

const INSTALL = `(() => {
  window.__probeShows = [];
  window.__hits = [];
  window.__direct = [];
  const safe = (value) => {
    try { return JSON.parse(JSON.stringify(value, (k, v) => (typeof v === 'function' ? 'fn:' + (v.name || 'anon') : v))); } catch { return String(value); }
  };
  const wrapShow = (path, holder) => {
    const descriptor = Object.getOwnPropertyDescriptor(holder, 'show');
    if (!descriptor || typeof descriptor.value !== 'function') return;
    const original = descriptor.value;
    const wrapper = function (...args) {
      window.__probeShows.push({ path, params: JSON.parse(JSON.stringify(safe(args[0]))), callback: typeof args[1] });
      return original.apply(this, args);
    };
    try { Object.defineProperty(holder, 'show', { value: wrapper, configurable: true, writable: true }); } catch {}
  };
  wrapShow('contextMenu', vivaldi.contextMenu);
  wrapShow('menubarMenu', vivaldi.menubarMenu);
  window.__probeRejections = [];
  window.addEventListener('unhandledrejection', (event) => window.__probeRejections.push(String((event.reason && event.reason.stack) || event.reason)));
  const row = document.querySelector('.WorkspacePopup button.workspace-item-wrapper');
  const propKey = Object.keys(row).find((k) => k.startsWith('__reactProps$'));
  window.__probeHasPropsKey = Boolean(propKey);
  if (propKey && row[propKey] && typeof row[propKey].onContextMenu === 'function') {
    const originalHandler = row[propKey].onContextMenu;
    row[propKey].onContextMenu = function (...args) {
      window.__hits.push('props-handler');
      try {
        const result = originalHandler.apply(this, args);
        window.__hits.push('handler-returned');
        return result;
      } catch (error) {
        window.__hits.push('handler-threw:' + String(error));
        throw error;
      }
    };
    window.__direct = { originalHandler: originalHandler };
  }
  return true;
})()`;

const TRIGGER_SYNTHETIC = `(() => {
  const row = document.querySelector('.WorkspacePopup button.workspace-item-wrapper');
  const box = row.getBoundingClientRect();
  row.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, buttons: 2, clientX: box.x + box.width / 2, clientY: box.y + box.height / 2 }));
  return true;
})()`;

const TRIGGER_DIRECT = `(() => {
  const row = document.querySelector('.WorkspacePopup button.workspace-item-wrapper');
  const propKey = Object.keys(row).find((k) => k.startsWith('__reactProps$'));
  const handler = row[propKey] && row[propKey].onContextMenu;
  if (typeof handler !== 'function') return 'no prop handler';
  const box = row.getBoundingClientRect();
  const event = { persist() {}, preventDefault() {}, stopPropagation() {}, isDefaultPrevented() { return false; }, isPropagationStopped() { return false; }, currentTarget: row, target: row, button: 2, buttons: 2, clientX: box.x + box.width / 2, clientY: box.y + box.height / 2, nativeEvent: { button: 2, buttons: 2, clientX: box.x + box.width / 2, clientY: box.y + box.height / 2, srcElement: row, path: [row] }, shiftKey: false, ctrlKey: false, altKey: false, metaKey: false };
  try { handler(event); } catch (error) { return 'threw ' + String(error); }
  return 'called';
})()`;

const READ = `JSON.stringify({
  hasPropsKey: window.__probeHasPropsKey,
  hits: window.__hits,
  shows: window.__probeShows,
  listeners: vivaldi.menubarMenu.onAction.hasListeners ? vivaldi.menubarMenu.onAction.hasListeners() : 'n/a',
  rejections: window.__probeRejections,
})`;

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
      await driver.evaluate(TRIGGER_SYNTHETIC);
      await new Promise((resolve) => setTimeout(resolve, 1500));
      driver.note(`diag ws after synthetic: ${await driver.evaluate<string>(READ)}`);
      const direct = await driver.evaluate<string>(TRIGGER_DIRECT);
      driver.note(`diag ws direct: ${direct}`);
      await new Promise((resolve) => setTimeout(resolve, 2000));
      driver.note(`diag ws after direct: ${await driver.evaluate<string>(READ)}`);
      await driver.press('Escape');
      await driver.press('Escape');
    } finally {
      await toolbars.write(original);
    }
  },
};

export default scenario;
