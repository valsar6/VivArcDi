import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { Toolbars } from './toolbar.js';

const PROBE = `(async () => {
  const out = {};
  const text = await (await fetch('chrome-extension://mpognobbkildjkofajifpdfhcoklimli/bundle.js')).text();
  const at = text.indexOf('webpackChunkgapp_browser_react');
  out.chunkContext = at < 0 ? 'none' : text.slice(Math.max(0, at - 300), at + 300);
  out.chunkType = typeof window.webpackChunkgapp_browser_react;
  out.chunkKeys = window.webpackChunkgapp_browser_react ? Object.keys(window.webpackChunkgapp_browser_react).slice(0, 20) : null;
  try {
    if (Array.isArray(window.webpackChunkgapp_browser_react)) {
      window.webpackChunkgapp_browser_react.push([['__vivarcdi_probe__'], {}, (req) => { window.__vivarcdiRequire = req; }]);
    }
  } catch (error) { out.pushError = String(error); }
  const req = window.__vivarcdiRequire;
  out.hasRequire = typeof req === 'function';
  if (out.hasRequire) {
    try {
      const mod = req(86671);
      out.modKeys = Object.keys(mod);
      out.modZKeys = mod.Z ? Object.keys(mod.Z) : null;
      if (mod.Z && typeof mod.Z.showDeleteWorkspace === 'function') out.showSource = String(mod.Z.showDeleteWorkspace).slice(0, 800);
    } catch (error) { out.modError = String(error); }
  }
  const showAt = text.indexOf('showDeleteWorkspace');
  out.showContext = showAt < 0 ? 'none' : text.slice(Math.max(0, showAt - 500), showAt + 900);

  const popup = document.querySelector('.WorkspacePopup');
  const row = popup && popup.querySelector('button.workspace-item-wrapper');
  const key = row && Object.keys(row).find((k) => k.startsWith('__reactFiber$'));
  let fiber = key ? row[key] : null;
  const contexts = [];
  const providers = [];
  for (let depth = 0; fiber && depth < 70; depth += 1, fiber = fiber.return) {
    let dep = fiber.dependencies && fiber.dependencies.firstContext;
    while (dep && contexts.length < 20) {
      const value = dep.memoizedValue;
      const entry = { depth, type: typeof value, isArray: Array.isArray(value) };
      if (value && typeof value === 'object') {
        entry.keys = Object.keys(value).slice(0, 60);
        const fns = {};
        for (const name of Object.keys(value)) {
          try { if (typeof value[name] === 'function') fns[name] = String(value[name]).slice(0, 300); } catch {}
        }
        entry.fns = fns;
      }
      contexts.push(entry);
      dep = dep.next;
    }
    const props = fiber.memoizedProps;
    if (props && typeof props === 'object' && props.value && typeof props.value === 'object' && !Array.isArray(props.value) && providers.length < 20) {
      const keys = Object.keys(props.value).slice(0, 40);
      if (keys.some((name) => /store|dispatch|dialog|menu|workspace|show/i.test(name)) || keys.includes('getState')) {
        const fns = {};
        for (const name of keys) {
          try { if (typeof props.value[name] === 'function') fns[name] = String(props.value[name]).slice(0, 200); } catch {}
        }
        providers.push({ depth, keys, fns });
      }
    }
  }
  out.contexts = contexts;
  out.providers = providers;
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
