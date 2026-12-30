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
  const out = { handler: typeof handler === 'function' ? String(handler).slice(0, 1500) : String(handler) };

  const frozen = {};
  for (const name of ['contextMenu', 'menubarMenu', 'menubar', 'bookmarkContextMenu', 'windowPrivate', 'utilities', 'tabsPrivate', 'prefs']) {
    try { frozen[name] = Object.isFrozen(vivaldi[name]); } catch (error) { frozen[name] = String(error); }
  }
  out.frozen = frozen;
  const showDescriptor = Object.getOwnPropertyDescriptor(vivaldi.menubarMenu, 'show');
  out.showDescriptor = showDescriptor && { writable: showDescriptor.writable, configurable: showDescriptor.configurable, get: typeof showDescriptor.get };

  const calls = [];
  const restorers = [];
  const safe = (value) => {
    try { return JSON.parse(JSON.stringify(value, (k, v) => (typeof v === 'function' ? 'fn:' + (v.name || 'anon') : v))); } catch { return String(value); }
  };
  const wrap = (path, holder, name) => {
    const originalFn = holder[name];
    if (typeof originalFn !== 'function') return;
    const wrapper = function (...args) {
      calls.push({ path, args: safe(args).slice(0, 2) });
      return originalFn.apply(this, args);
    };
    try {
      Object.defineProperty(holder, name, { value: wrapper, configurable: true, writable: true });
      restorers.push(() => { try { Object.defineProperty(holder, name, { value: originalFn, configurable: true, writable: true }); } catch {} });
    } catch {}
  };
  for (const name of Object.keys(vivaldi)) {
    let value;
    try { value = vivaldi[name]; } catch { continue; }
    if (value && typeof value === 'object') {
      for (const sub of Object.keys(value)) {
        if (typeof value[sub] === 'function') wrap('vivaldi.' + name + '.' + sub, value, sub);
      }
    }
  }
  try {
    const box = row.getBoundingClientRect();
    const event = { persist() {}, preventDefault() {}, stopPropagation() {}, isDefaultPrevented() { return false; }, isPropagationStopped() { return false; }, currentTarget: row, target: row, button: 2, buttons: 2, clientX: box.x + box.width / 2, clientY: box.y + box.height / 2, nativeEvent: { button: 2, buttons: 2, clientX: box.x + box.width / 2, clientY: box.y + box.height / 2 }, shiftKey: false, ctrlKey: false, altKey: false, metaKey: false };
    const result = handler(event);
    if (result && typeof result.then === 'function') { await result; }
    await new Promise((resolve) => setTimeout(resolve, 400));
  } catch (error) { out.handlerError = String(error); }
  restorers.forEach((restore) => restore());
  out.calls = calls.map((call) => ({ path: call.path, args: JSON.stringify(call.args).slice(0, 1500) }));

  try {
    const scripts = performance.getEntriesByType('resource').map((entry) => entry.name).filter((name) => name.endsWith('.js'));
    out.scripts = scripts.slice(0, 20);
    const bundle = scripts.find((name) => name.includes('bundle.js')) || '';
    if (bundle) {
      const text = await (await fetch(bundle)).text();
      out.bundleSize = text.length;
      const at = text.indexOf('workspace-item-wrapper');
      out.snippet = at < 0 ? 'no match' : text.slice(Math.max(0, at - 1500), at + 2500);
      const pattern = /deleteWorkspace|removeWorkspace|workspaceDelete|delete-workspace|remove-workspace|Delete Workspace|delete_workspace/gi;
      const hits = [];
      let match;
      while ((match = pattern.exec(text)) !== null && hits.length < 4) {
        hits.push({ at: match.index, text: text.slice(Math.max(0, match.index - 300), match.index + 500) });
      }
      out.deleteHits = hits;
    }
  } catch (error) { out.bundleError = String(error); }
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
