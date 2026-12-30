import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { Toolbars } from './toolbar.js';

const PROBE = `(async () => {
  const popup = document.querySelector('.WorkspacePopup');
  if (!popup) return 'no popup';
  const row = popup.querySelector('button.workspace-item-wrapper');
  if (!row) return 'no row';
  const out = {};
  const key = Object.keys(row).find((k) => k.startsWith('__reactFiber$'));
  let fiber = key ? row[key] : null;
  const sources = [];
  const values = [];
  const safe = (value) => {
    try { return JSON.parse(JSON.stringify(value, (k, v) => (typeof v === 'function' ? 'fn:' + (v.name || 'anon') : v))); } catch { return String(value); }
  };
  for (let depth = 0; fiber && depth < 25; depth += 1, fiber = fiber.return) {
    const type = fiber.type;
    if (typeof type === 'function' && sources.length < 6) {
      sources.push({ depth, kind: 'fn', name: type.name || 'anon', source: String(type).slice(0, 9000) });
    } else if (type && typeof type === 'object' && type.render && sources.length < 6) {
      sources.push({ depth, kind: 'fwd', name: type.render.name || 'anon', source: String(type.render).slice(0, 9000) });
    }
    const props = fiber.memoizedProps;
    if (props && typeof props === 'object' && 'value' in props && 'children' in props && props.value && typeof props.value === 'object') {
      const entry = { depth, keys: Object.keys(props.value).slice(0, 60) };
      const fns = {};
      for (const name of Object.keys(props.value)) {
        if (typeof props.value[name] === 'function') fns[name] = String(props.value[name]).slice(0, 1200);
      }
      entry.fns = fns;
      values.push(entry);
    }
  }
  out.sources = sources;
  out.values = values;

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
  out.commandDelete = around('CONTEXT_WORKSPACE_DELETE', 700, 1200, 5);
  out.remove = around('removeWorkspace(', 250, 450, 8);
  out.dialog = around('dialog-delete-workspace', 600, 1400, 3);
  out.popupComp = around('hidePopup', 2500, 2500, 2);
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
