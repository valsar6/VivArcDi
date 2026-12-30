import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { Toolbars } from './toolbar.js';

const INSTALL_WRAP = `(() => {
  if (window.__probeCalls) return true;
  window.__probeCalls = [];
  const safe = (value) => {
    try { return JSON.parse(JSON.stringify(value, (k, v) => (typeof v === 'function' ? 'fn:' + (v.name || 'anon') : v))); } catch { return String(value); }
  };
  window.__probeRestore = [];
  const wrap = (path, holder, name) => {
    const descriptor = Object.getOwnPropertyDescriptor(holder, name);
    if (!descriptor || typeof descriptor.value !== 'function') return;
    const originalFn = descriptor.value;
    const wrapper = function (...args) {
      window.__probeCalls.push({ path, args: JSON.stringify(safe(args).slice(0, 2)).slice(0, 3000) });
      if (/menubarMenu\\.show|contextMenu\\.show/.test(path)) {
        window.__probeMenuCallback = typeof args[1] === 'function' ? 'fn' : typeof args[1];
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
  return true;
})()`;

const SCAN = `(() => {
  const labels = ['Delete Workspace', 'Edit Workspace', 'Hibernate', 'Open in a New Window'];
  const bodyText = document.body.innerText || '';
  const found = labels.filter((label) => bodyText.includes(label));
  return JSON.stringify({ found, menuCallback: window.__probeMenuCallback || null, calls: window.__probeCalls || [], popup: document.querySelector('.WorkspacePopup') !== null });
})()`;

const TRIGGER_HANDLER = `(() => {
  const row = document.querySelector('.WorkspacePopup button.workspace-item-wrapper');
  if (!row) return 'no row';
  const key = Object.keys(row).find((k) => k.startsWith('__reactFiber$'));
  const handler = row[key] && row[key].memoizedProps.onContextMenu;
  if (typeof handler !== 'function') return 'no handler';
  const box = row.getBoundingClientRect();
  const event = { persist() {}, preventDefault() {}, stopPropagation() {}, isDefaultPrevented() { return false; }, isPropagationStopped() { return false; }, currentTarget: row, target: row, button: 2, buttons: 2, clientX: box.x + box.width / 2, clientY: box.y + box.height / 2, nativeEvent: { button: 2, buttons: 2, clientX: box.x + box.width / 2, clientY: box.y + box.height / 2 }, shiftKey: false, ctrlKey: false, altKey: false, metaKey: false };
  try { handler(event); } catch (error) { return 'error ' + String(error); }
  return 'called';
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
      await driver.evaluate(INSTALL_WRAP);
      const called = await driver.evaluate<string>(TRIGGER_HANDLER);
      driver.note(`diag ws handler called: ${called}`);
      await new Promise((resolve) => setTimeout(resolve, 1500));
      driver.note(`diag ws menu handler: ${await driver.evaluate<string>(SCAN)}`);
      await driver.press('Escape');
      await driver.evaluate('(window.__probeRestore || []).forEach((restore) => restore())');
      await driver.waitFor(`!document.querySelector(${JSON.stringify(driver.selector('workspacePopup'))})`, 1000).catch(() => undefined);
    } finally {
      await toolbars.write(original);
    }
  },
};

export default scenario;
