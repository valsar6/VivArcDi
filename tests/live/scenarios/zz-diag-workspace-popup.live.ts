import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { Toolbars } from './toolbar.js';

const PROBE = `(async () => {
  const popup = document.querySelector('.WorkspacePopup');
  if (!popup) return 'no popup';
  const row = popup.querySelector('button.workspace-item-wrapper');
  if (!row) return 'no row';
  const key = Object.keys(row).find((k) => k.startsWith('__reactFiber$'));
  const fiber = key ? row[key] : null;
  const props = fiber && fiber.memoizedProps;
  const handler = props && props.onContextMenu;
  const keyHandler = props && props.onKeyDown;
  const descriptor = Object.getOwnPropertyDescriptor(vivaldi.contextMenu, 'show');
  const api = { frozen: Object.isFrozen(vivaldi.contextMenu), descriptor: descriptor && { writable: descriptor.writable, configurable: descriptor.configurable, get: typeof descriptor.get }, keys: Object.keys(vivaldi.contextMenu) };
  const vivaldiKeys = Object.keys(vivaldi);
  const nested = {};
  for (const name of vivaldiKeys) {
    try { const value = vivaldi[name]; if (value && typeof value === 'object') nested[name] = Object.keys(value).slice(0, 40); } catch {}
  }
  const chromeKeys = Object.keys(chrome).slice(0, 80);
  const out = { api, vivaldiKeys, nested, chromeKeys, handler: typeof handler === 'function' ? String(handler).slice(0, 1500) : String(handler), keyHandler: typeof keyHandler === 'function' ? String(keyHandler).slice(0, 800) : String(keyHandler) };
  const original = vivaldi.contextMenu.show;
  let captured = null;
  let patched = false;
  try {
    vivaldi.contextMenu.show = function (...args) { captured = { params: args[0], callback: typeof args[1] }; return undefined; };
    patched = vivaldi.contextMenu.show !== original;
    if (!patched) {
      Object.defineProperty(vivaldi.contextMenu, 'show', { value: function (...args) { captured = { params: args[0], callback: typeof args[1] }; return undefined; }, configurable: true, writable: true });
      patched = vivaldi.contextMenu.show !== original;
    }
  } catch (error) { out.patchError = String(error); }
  out.patched = patched;
  if (patched && typeof handler === 'function') {
    try {
      const box = row.getBoundingClientRect();
      const event = { preventDefault() {}, stopPropagation() {}, currentTarget: row, target: row, button: 2, buttons: 2, clientX: box.x + box.width / 2, clientY: box.y + box.height / 2, nativeEvent: { button: 2 }, shiftKey: false, ctrlKey: false, altKey: false, metaKey: false };
      const result = handler(event);
      if (result && typeof result.then === 'function') { await result; }
      await new Promise((resolve) => setTimeout(resolve, 300));
    } catch (error) { out.handlerError = String(error); }
  }
  try { vivaldi.contextMenu.show = original; } catch {}
  out.captured = captured ? JSON.parse(JSON.stringify(captured, (k, v) => (typeof v === 'function' ? 'fn:' + (v.name || 'anon') : v))) : null;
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
