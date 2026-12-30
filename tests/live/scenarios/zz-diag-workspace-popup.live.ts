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
      window.__probeCalls.push({ path, args: JSON.stringify(safe(args).slice(0, 2)).slice(0, 1500) });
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
  window.__probeMenu = (() => {
    const found = [];
    const walk = (root) => {
      for (const el of root.querySelectorAll('*')) {
        if (el.shadowRoot) walk(el.shadowRoot);
      }
      const text = root.body ? root.body.innerText : '';
      for (const label of ['Delete Workspace', 'Edit Workspace', 'Hibernate', 'Open in a New Window']) {
        if (text.includes(label)) found.push(label);
      }
    };
    try { walk(document); } catch {}
    return found;
  })();
  return true;
})()`;

const SCAN = `(() => {
  const labels = ['Delete Workspace', 'Edit Workspace', 'Hibernate', 'Open in a New Window'];
  const bodyText = document.body.innerText || '';
  const found = labels.filter((label) => bodyText.includes(label));
  const menus = [...document.querySelectorAll('[role="menu"], [class*="menu"], [class*="Menu"], [class*="context"], [class*="Context"]')]
    .filter((el) => !el.closest('.WorkspacePopup') && !el.closest('#browser'))
    .map((el) => el.tagName + '.' + String(el.className || '').slice(0, 60) + ' :: ' + (el.textContent || '').trim().slice(0, 100)).slice(0, 20);
  const bodyKids = [...document.body.children].map((el) => el.tagName + '#' + el.id + '.' + String(el.className || '').slice(0, 40));
  return JSON.stringify({ found, menus, bodyKids, calls: window.__probeCalls || [] });
})()`;

const TRIGGER_REAL = `(() => {
  const row = document.querySelector('.WorkspacePopup button.workspace-item-wrapper');
  const box = row.getBoundingClientRect();
  row.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, buttons: 2, clientX: box.x + box.width / 2, clientY: box.y + box.height / 2 }));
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
      driver.note(`diag ws menu before: ${await driver.evaluate<string>(SCAN)}`);
      await driver.evaluate(TRIGGER_REAL);
      await new Promise((resolve) => setTimeout(resolve, 1200));
      driver.note(`diag ws menu real: ${await driver.evaluate<string>(SCAN)}`);
      await driver.press('Escape');
      await new Promise((resolve) => setTimeout(resolve, 300));
      await driver.evaluate(TRIGGER_HANDLER);
      await new Promise((resolve) => setTimeout(resolve, 1200));
      driver.note(`diag ws menu handler: ${await driver.evaluate<string>(SCAN)}`);
      await driver.press('Escape');
      await driver.evaluate('(window.__probeRestore || []).forEach((restore) => restore())');
      await driver.press('Escape');
      await driver.waitFor(`!document.querySelector(${JSON.stringify(driver.selector('workspacePopup'))})`, 1000).catch(() => undefined);
    } finally {
      await toolbars.write(original);
    }
  },
};

export default scenario;
