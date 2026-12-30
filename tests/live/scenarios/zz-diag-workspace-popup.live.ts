import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { Toolbars } from './toolbar.js';

interface MenuItem {
  id?: string;
  action?: string;
  name?: string;
  label?: string;
}

interface MenuNode {
  item?: MenuItem;
  children?: MenuNode[];
}

const INSTALL = `(() => {
  window.__probeShows = [];
  window.__probeRejections = [];
  window.addEventListener('unhandledrejection', (event) => window.__probeRejections.push(String((event.reason && event.reason.stack) || event.reason)));
  const api = vivaldi.contextMenu;
  const descriptor = Object.getOwnPropertyDescriptor(api, 'show');
  const original = descriptor.value;
  const wrapper = function (...args) {
    window.__probeShows.push(JSON.parse(JSON.stringify(args[0], (k, v) => (typeof v === 'function' ? 'fn' : v))));
    return original.apply(this, args);
  };
  Object.defineProperty(api, 'show', { value: wrapper, configurable: true, writable: true });
  window.__probeRestore = () => { try { Object.defineProperty(api, 'show', { value: original, configurable: true, writable: true }); } catch {} };
  return true;
})()`;

const ATTEMPT = `(() => {
  window.__probeShows = [];
  const row = document.querySelector('.WorkspacePopup button.workspace-item-wrapper');
  if (!row) return 'no row';
  const propKey = Object.keys(row).find((k) => k.startsWith('__reactProps$'));
  const handler = row[propKey] && row[propKey].onContextMenu;
  if (typeof handler !== 'function') return 'no handler';
  const box = row.getBoundingClientRect();
  const event = { persist() {}, preventDefault() {}, stopPropagation() {}, isDefaultPrevented() { return false; }, isPropagationStopped() { return false; }, currentTarget: row, target: row, button: 2, buttons: 2, clientX: box.x + box.width / 2, clientY: box.y + box.height / 2, nativeEvent: { button: 2, buttons: 2, clientX: box.x + box.width / 2, clientY: box.y + box.height / 2, srcElement: row, path: [row] }, shiftKey: false, ctrlKey: false, altKey: false, metaKey: false };
  try { handler(event); } catch (error) { return 'threw ' + String(error); }
  return 'called';
})()`;

const READ = `JSON.stringify({ shows: window.__probeShows, listeners: vivaldi.menubarMenu.onAction.hasListeners ? vivaldi.menubarMenu.onAction.hasListeners() : 'n/a', rejections: window.__probeRejections, dialog: document.querySelector('.dialog-delete-workspace') !== null })`;

const NAMES = `new Promise((resolve) => vivaldi.prefs.get('vivaldi.workspaces.list', (result) => resolve((result.value ?? []).map((entry) => entry.name))))`;

const CLICK_DELETE = `(() => {
  const dialog = document.querySelector('.dialog-delete-workspace');
  if (!dialog) return 'no dialog';
  const input = dialog.querySelector('input.danger');
  if (!input) return 'no button';
  input.click();
  return 'clicked';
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
      await driver.evaluate(INSTALL);
      driver.note(`diag ws names before: ${JSON.stringify(await driver.evaluate<string[]>(NAMES))}`);
      let shows: Array<{ children?: MenuNode[] }> = [];
      for (let attempt = 0; attempt < 20 && shows.length === 0; attempt += 1) {
        const called = await driver.evaluate<string>(ATTEMPT);
        await new Promise((resolve) => setTimeout(resolve, 1000));
        const read = JSON.parse(await driver.evaluate<string>(READ)) as { shows: Array<{ children?: MenuNode[] }>; listeners: boolean; rejections: string[] };
        shows = read.shows;
        driver.note(`diag ws attempt ${attempt}: ${called} shows=${shows.length} listeners=${String(read.listeners)} rejections=${JSON.stringify(read.rejections).slice(0, 300)}`);
      }
      if (shows.length > 0) {
        const flat: MenuItem[] = [];
        const walk = (nodes: MenuNode[] | undefined): void => {
          for (const node of nodes ?? []) {
            if (node.item) flat.push(node.item);
            walk(node.children);
          }
        };
        walk(shows[0]?.children);
        driver.note(`diag ws menu items: ${JSON.stringify(flat).slice(0, 2500)}`);
        const del = flat.find((item) => /delete/i.test(String(item.action ?? '')) || /delete/i.test(String(item.name ?? '')) || /delete/i.test(String(item.label ?? '')));
        driver.note(`diag ws delete item: ${JSON.stringify(del)}`);
        if (del?.id !== undefined) {
          await driver.evaluate(`vivaldi.menubarMenu.onAction.dispatch(${JSON.stringify(del.id)})`);
          await new Promise((resolve) => setTimeout(resolve, 700));
          driver.note(`diag ws after dispatch: ${await driver.evaluate<string>(READ)}`);
          driver.note(`diag ws click: ${await driver.evaluate<string>(CLICK_DELETE)}`);
          await new Promise((resolve) => setTimeout(resolve, 1500));
          driver.note(`diag ws names after: ${JSON.stringify(await driver.evaluate<string[]>(NAMES))}`);
        }
      }
      await driver.press('Escape');
      await driver.press('Escape');
      await driver.evaluate('window.__probeRestore && window.__probeRestore()');
    } finally {
      await toolbars.write(original);
    }
  },
};

export default scenario;
