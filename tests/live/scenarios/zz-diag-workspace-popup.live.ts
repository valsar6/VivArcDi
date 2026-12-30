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
      await driver.rightClick('.WorkspacePopup button.workspace-item-wrapper');
      await driver.evaluate('new Promise((resolve) => setTimeout(resolve, 600))');
      const menu = await driver.evaluate<string>(`(() => {
        const items = [...document.querySelectorAll('[role="menu"], [role="menuitem"], .menu, .ContextMenu, [class*="context"], [class*="Context"]')]
          .filter((el) => !el.closest('.WorkspacePopup'))
          .map((el) => el.tagName + '.' + String(el.className || '').slice(0, 50) + ' :: ' + (el.textContent || '').trim().slice(0, 120));
        const popupStill = document.querySelector('.WorkspacePopup') !== null;
        const bodyKids = [...document.body.children].map((el) => el.tagName + '#' + el.id + '.' + String(el.className || '').slice(0, 40));
        return JSON.stringify({ items: items.slice(0, 40), popupStill, bodyKids: bodyKids.slice(-10) });
      })()`);
      driver.note(`diag ws contextmenu: ${menu}`);
      await driver.press('Escape');
      await driver.press('Escape');
      await driver.waitFor(`!document.querySelector(${JSON.stringify(driver.selector('workspacePopup'))})`, 1000).catch(() => undefined);
    } finally {
      await toolbars.write(original);
    }
  },
};

export default scenario;
