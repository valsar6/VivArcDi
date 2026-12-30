import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { Toolbars } from './toolbar.js';

const PROBE = `(async () => {
  const popup = document.querySelector('.WorkspacePopup');
  if (!popup) return 'no popup';
  const row = popup.querySelector('button.workspace-item-wrapper');
  if (!row) return 'no row';
  const out = { location: String(location.href), scripts: [...document.querySelectorAll('script')].map((s) => s.src || 'inline:' + (s.textContent || '').length).slice(0, 20) };

  const calls = [];
  const restorers = [];
  const safe = (value) => {
    try { return JSON.parse(JSON.stringify(value, (k, v) => (typeof v === 'function' ? 'fn:' + (v.name || 'anon') : v))); } catch { return String(value); }
  };
  const wrap = (path, holder, name) => {
    const descriptor = Object.getOwnPropertyDescriptor(holder, name);
    if (!descriptor || typeof descriptor.value !== 'function') return;
    const originalFn = descriptor.value;
    const wrapper = function (...args) {
      calls.push({ path, args: JSON.stringify(safe(args).slice(0, 2)).slice(0, 1200) });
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
      for (const sub of Object.keys(value)) wrap('vivaldi.' + name + '.' + sub, value, sub);
    }
  }
  try {
    const box = row.getBoundingClientRect();
    row.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, buttons: 2, clientX: box.x + box.width / 2, clientY: box.y + box.height / 2 }));
    await new Promise((resolve) => setTimeout(resolve, 500));
  } catch (error) { out.dispatchError = String(error); }
  restorers.forEach((restore) => restore());
  out.calls = calls;
  out.domMenus = document.querySelectorAll('[role="menu"], [class*="Menu"]').length;
  out.popupStill = document.querySelector('.WorkspacePopup') !== null;

  try {
    const url = 'chrome-extension://mpognobbkildjkofajifpdfhcoklimli/bundle.js';
    const response = await fetch(url);
    const text = await response.text();
    out.bundle = { status: response.status, size: text.length };
    const at = text.indexOf('workspace-item-wrapper');
    out.workspaceSnippet = at < 0 ? 'no match' : text.slice(Math.max(0, at - 2000), at + 3000);
    const hits = [];
    const pattern = /deleteWorkspace|removeWorkspace|workspaceDelete|delete-workspace|remove-workspace|Delete Workspace|delete_workspace|workspaces\\.list/g;
    let match;
    while ((match = pattern.exec(text)) !== null && hits.length < 6) {
      hits.push({ at: match.index, text: text.slice(Math.max(0, match.index - 250), match.index + 700) });
    }
    out.hits = hits;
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
      await driver.press('Escape');
      await driver.waitFor(`!document.querySelector(${JSON.stringify(driver.selector('workspacePopup'))})`, 1000).catch(() => undefined);
    } finally {
      await toolbars.write(original);
    }
  },
};

export default scenario;
