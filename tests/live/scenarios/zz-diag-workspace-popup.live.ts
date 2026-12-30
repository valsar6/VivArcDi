import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { Toolbars } from './toolbar.js';

const PROBE = `(async () => {
  const out = {};
  const text = await (await fetch('chrome-extension://mpognobbkildjkofajifpdfhcoklimli/bundle.js')).text();
  const chunkNames = [...new Set((text.match(/webpackChunk[A-Za-z0-9_]*/g) || []))];
  out.chunkNames = chunkNames;
  out.globals = Object.keys(window).filter((name) => /webpack|chunk|vivaldi/i.test(name)).slice(0, 40);
  for (const name of chunkNames) {
    try {
      if (!Array.isArray(window[name])) continue;
      window[name].push([['__vivarcdi_probe__'], {}, (req) => { window.__vivarcdiRequire = req; }]);
    } catch (error) { out.pushError = String(error); }
  }
  const req = window.__vivarcdiRequire;
  out.hasRequire = typeof req === 'function';
  if (out.hasRequire) {
    out.requireKeys = Object.keys(req).slice(0, 30);
    try {
      const mod = req(86671);
      out.modKeys = Object.keys(mod);
      out.modZKeys = mod.Z ? Object.keys(mod.Z) : null;
    } catch (error) { out.modError = String(error); }
    const showHits = [...text.matchAll(/showDeleteWorkspace/g)].map((m) => m.index).slice(0, 5);
    out.showHits = showHits.map((at) => text.slice(Math.max(0, at - 300), at + 500));
  }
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
