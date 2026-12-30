import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { Toolbars } from './toolbar.js';

const INSTALL = `(() => {
  window.__probeCalls = [];
  window.__probeRestore = [];
  const safe = (value) => {
    try { return JSON.parse(JSON.stringify(value, (k, v) => (typeof v === 'function' ? 'fn:' + (v.name || 'anon') : v))); } catch { return String(value); }
  };
  const wrap = (path, holder, name) => {
    const descriptor = Object.getOwnPropertyDescriptor(holder, name);
    if (!descriptor || typeof descriptor.value !== 'function') return;
    const originalFn = descriptor.value;
    const wrapper = function (...args) {
      const entry = { path, args: JSON.stringify(safe(args).slice(0, 2)).slice(0, 4000) };
      window.__probeCalls.push(entry);
      if (path === 'vivaldi.menubarMenu.show' || path === 'vivaldi.contextMenu.show') {
        window.__probeShow = { path, args: JSON.stringify(safe(args).slice(0, 2)).slice(0, 4000), callback: typeof args[1] === 'function' };
        window.__probeCallback = typeof args[1] === 'function' ? args[1] : null;
        return undefined;
      }
      return originalFn.apply(this, args);
    };
    try {
      Object.defineProperty(holder, name, { value: wrapper, configurable: true, writable: true });
      window.__probeRestore.push(() => { try { Object.defineProperty(holder, name, { value: originalFn, configurable: true, writable: true }); } catch {} });
    } catch {}
  };
  for (const name of Object.keys(vivaldi)) {
    let value;
    try { value = vivaldi[name]; } catch { continue; }
    if (value && typeof value === 'object') {
      for (const sub of Object.keys(value)) wrap('vivaldi.' + name + '.' + sub, value, sub);
    }
  }
  window.__probeRejections = [];
  window.addEventListener('unhandledrejection', (event) => window.__probeRejections.push(String((event.reason && event.reason.stack) || event.reason)));
  const menubar = vivaldi.menubarMenu;
  window.__probeEventShape = {
    onActionKeys: menubar.onAction ? Object.keys(menubar.onAction) : null,
    onActionProto: menubar.onAction ? Object.getOwnPropertyNames(Object.getPrototypeOf(menubar.onAction)) : null,
    showKeys: Object.keys(menubar.show || {}),
    showSource: String(menubar.show).slice(0, 300),
  };
  return true;
})()`;

const TRIGGER_HANDLER = `(() => {
  const row = document.querySelector('.WorkspacePopup button.workspace-item-wrapper');
  const key = Object.keys(row).find((k) => k.startsWith('__reactFiber$'));
  const handler = row[key].memoizedProps.onContextMenu;
  const box = row.getBoundingClientRect();
  const event = { persist() {}, preventDefault() {}, stopPropagation() {}, isDefaultPrevented() { return false; }, isPropagationStopped() { return false; }, currentTarget: row, target: row, button: 2, buttons: 2, clientX: box.x + box.width / 2, clientY: box.y + box.height / 2, nativeEvent: { button: 2, buttons: 2, clientX: box.x + box.width / 2, clientY: box.y + box.height / 2 }, shiftKey: false, ctrlKey: false, altKey: false, metaKey: false };
  handler(event);
  return true;
})()`;

const READ = `JSON.stringify({ show: window.__probeShow || null, calls: window.__probeCalls || [], rejections: window.__probeRejections || [], eventShape: window.__probeEventShape || null, callback: window.__probeCallback ? String(window.__probeCallback).slice(0, 1200) : null })`;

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
      await driver.evaluate(TRIGGER_HANDLER);
      await new Promise((resolve) => setTimeout(resolve, 900));
      driver.note(`diag ws probe: ${await driver.evaluate<string>(READ)}`);
      throw new Error('diag menu screenshot');
    } finally {
      await toolbars.write(original);
    }
  },
};

export default scenario;
