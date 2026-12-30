import type { Driver } from '../../../scripts/live/Driver.js';

const STATE = `(async () => {
  const names = await new Promise((resolve) => vivaldi.prefs.get('vivaldi.workspaces.list', (r) => resolve((r.value ?? r ?? []).map((e) => e.name + '#' + e.id))));
  const tree = await chrome.bookmarks.getTree();
  const walk = (nodes, path) => (nodes ?? []).flatMap((node) => node.children ? walk(node.children, path.concat(node.title ?? '')) : [path.concat(node.title ?? '', node.url ?? '').join('/')]);
  const store = walk(tree, []).filter((line) => line.includes('VivArcDi Sync'));
  const tabs = await chrome.tabs.query({});
  return JSON.stringify({ names, store, tabs: tabs.map((t) => (t.active ? '*' : '') + (t.url || t.pendingUrl || '')) });
})()`;

export async function diagState(driver: Driver): Promise<string> {
  return driver.evaluate<string>(STATE).catch((error: unknown) => `unreadable: ${String(error)}`);
}

export async function diagTabs(driver: Driver, label: string): Promise<void> {
  const tabs = await driver.evaluate<string>(`chrome.tabs.query({}).then((all) => JSON.stringify(all.map((t) => {
    let ws = null;
    try { ws = JSON.parse(t.vivExtData || '{}').workspaceId ?? null; } catch {}
    return (t.active ? '*' : '') + (t.url || t.pendingUrl || '') + '@' + ws;
  })))`).catch(() => 'unreadable');
  driver.note(`diag[${Date.now()}] ${label}: ${tabs}`);
}
