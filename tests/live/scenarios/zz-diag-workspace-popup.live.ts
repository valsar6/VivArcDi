import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { Toolbars } from './toolbar.js';

const DUMP = `(() => {
  const popup = document.querySelector('.WorkspacePopup');
  if (!popup) return 'no popup';
  const controls = [...popup.querySelectorAll('button, [role="button"], input, a, [tabindex]')].map((el) =>
    el.tagName + (el.getAttribute('aria-label') ? ' aria=' + el.getAttribute('aria-label') : '') + (el.getAttribute('title') ? ' title=' + el.getAttribute('title') : '') + ' cls=' + String(el.className || '').slice(0, 60) + ' text=' + (el.textContent || '').trim().slice(0, 30));
  const row = popup.querySelector('button.workspace-item-wrapper');
  const chain = [];
  if (row) {
    const key = Object.keys(row).find((k) => k.startsWith('__reactFiber$'));
    let fiber = key ? row[key] : null;
    for (let depth = 0; fiber && depth < 15; depth += 1) {
      const p = fiber.memoizedProps;
      if (p && typeof p === 'object') {
        const name = typeof fiber.type === 'function' ? (fiber.type.name || 'fn') : String(fiber.type);
        chain.push(name + ':' + Object.keys(p).join('|'));
      }
      fiber = fiber.return;
    }
  }
  return JSON.stringify({ html: popup.outerHTML.slice(0, 5000), controls, chain });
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
      driver.note(`diag ws popup: ${await driver.evaluate<string>(DUMP)}`);
      const menu = await driver.evaluate<string>(`(async () => {
        const api = vivaldi.contextMenu;
        const original = api.show;
        window.__diagMenu = null;
        api.show = function (params, ...rest) { window.__diagMenu = { params: params && params.items, rest: rest.length, hasCallback: typeof (arguments[1]) === 'function' }; return undefined; };
        const row = document.querySelector('.WorkspacePopup button.workspace-item-wrapper');
        if (!row) { api.show = original; return 'no row'; }
        const box = row.getBoundingClientRect();
        row.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, buttons: 2, clientX: box.x + box.width / 2, clientY: box.y + box.height / 2 }));
        await new Promise((resolve) => setTimeout(resolve, 300));
        api.show = original;
        const captured = window.__diagMenu;
        return JSON.stringify(captured, (key, value) => (typeof value === 'function' ? 'fn:' + (value.name || 'anon') : value));
      })()`);
      driver.note(`diag ws contextmenu: ${menu}`);
      await driver.press('Escape');
      await driver.waitFor(`!document.querySelector(${JSON.stringify(driver.selector('workspacePopup'))})`, 1000).catch(() => undefined);
    } finally {
      await toolbars.write(original);
    }
  },
};

export default scenario;
