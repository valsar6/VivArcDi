import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { Toolbars } from './toolbar.js';

interface MenuItem {
  id?: string;
  action?: string;
  name?: string;
}

interface MenuNode {
  item?: MenuItem;
  children?: MenuNode[];
}

const INSTALL = `(() => {
  window.__probeShows = [];
  window.__probeRestore = [];
  const safe = (value) => {
    try { return JSON.parse(JSON.stringify(value, (k, v) => (typeof v === 'function' ? 'fn:' + (v.name || 'anon') : v))); } catch { return String(value); }
  };
  const api = vivaldi.contextMenu;
  const original = api.show;
  const wrapper = function (...args) {
    window.__probeShows.push({ params: JSON.parse(JSON.stringify(safe(args[0]))), callback: typeof args[1] });
    window.__probeCallback = typeof args[1] === 'function' ? args[1] : null;
    return original.apply(this, args);
  };
  Object.defineProperty(api, 'show', { value: wrapper, configurable: true, writable: true });
  window.__probeRestore.push(() => { try { Object.defineProperty(api, 'show', { value: original, configurable: true, writable: true }); } catch {} });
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

const READ_SHOW = `JSON.stringify({
  shows: window.__probeShows,
  listeners: vivaldi.menubarMenu.onAction.hasListeners ? vivaldi.menubarMenu.onAction.hasListeners() : 'n/a',
  dialog: document.querySelector('.dialog-delete-workspace') !== null,
})`;

const CLICK_DELETE = `(() => {
  const dialog = document.querySelector('.dialog-delete-workspace');
  if (!dialog) return 'no dialog';
  const input = dialog.querySelector('input.danger');
  if (!input) return 'no button';
  input.click();
  return 'clicked';
})()`;

const NAMES = `new Promise((resolve) => vivaldi.prefs.get('vivaldi.workspaces.list', (result) => resolve((result.value ?? []).map((entry) => entry.name))))`;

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
      await driver.evaluate(INSTALL);
      driver.note(`diag ws names before: ${JSON.stringify(await driver.evaluate<string[]>(NAMES))}`);
      await driver.evaluate(TRIGGER_HANDLER);
      await new Promise((resolve) => setTimeout(resolve, 900));
      driver.note(`diag ws show: ${await driver.evaluate<string>(READ_SHOW)}`);
      const shows = (JSON.parse(await driver.evaluate<string>(READ_SHOW)) as { shows: Array<{ params?: { children?: MenuNode[] } }> }).shows;
      const children = shows[0]?.params?.children ?? [];
      const flat: MenuItem[] = [];
      const walk = (nodes: MenuNode[]): void => {
        for (const node of nodes) {
          if (node.item) flat.push(node.item);
          if (node.children) walk(node.children);
        }
      };
      walk(children);
      const del = flat.find((item) => /delete/i.test(String(item.action ?? '')) || /delete/i.test(String(item.name ?? '')));
      driver.note(`diag ws delete item: ${JSON.stringify(del)}`);
      if (del !== undefined && del.id !== undefined) {
        await driver.evaluate(`vivaldi.menubarMenu.onAction.dispatch(${JSON.stringify(del.id)})`);
        await new Promise((resolve) => setTimeout(resolve, 600));
        driver.note(`diag ws after dispatch: ${await driver.evaluate<string>(READ_SHOW)}`);
        driver.note(`diag ws click: ${await driver.evaluate<string>(CLICK_DELETE)}`);
        await new Promise((resolve) => setTimeout(resolve, 1500));
        driver.note(`diag ws names after: ${JSON.stringify(await driver.evaluate<string[]>(NAMES))}`);
      }
      await driver.press('Escape');
      await driver.press('Escape');
    } finally {
      await toolbars.write(original);
    }
  },
};

export default scenario;
