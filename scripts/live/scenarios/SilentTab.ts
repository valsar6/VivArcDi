import type { Driver } from '../Driver.js';

const HELPERS = `
  const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const NAMES = ['loadstart', 'loadcommit', 'loadstop', 'sslstatechanged', 'exit'];
  if (!window.silentTab) {
    const store = { log: [], ids: new WeakMap(), next: 1, moves: [] };
    window.silentTab = store;
    store.id = (node) => { if (!store.ids.has(node)) store.ids.set(node, store.next++); return 'e' + store.ids.get(node); };
    for (const name of NAMES) document.addEventListener(name, (event) => {
      if (event.target?.localName !== 'webview' || event.isTopLevel === false) return;
      store.log.push([event.target.getAttribute('tab_id'), name === 'sslstatechanged' ? 'ssl=' + event.SSLState : name]);
    }, true);
    new MutationObserver((records) => {
      for (const record of records) for (const kind of ['removedNodes', 'addedNodes']) for (const node of record[kind]) {
        if (node.nodeType !== 1) continue;
        const views = node.matches('webview[tab_id]') ? [node] : [...node.querySelectorAll('webview[tab_id]')];
        for (const view of views) store.moves.push([view.getAttribute('tab_id'), (kind === 'addedNodes' ? '+' : '-') + store.id(view) + (node === view ? '' : ' in ' + String(node.className).slice(0, 40))]);
      }
    }).observe(document, { childList: true, subtree: true });
  }
  const store = window.silentTab;
  const check = async (id) => {
    const view = document.querySelector('webview[tab_id="' + id + '"]');
    const moves = store.moves.filter(([tab]) => tab === String(id)).map(([, what]) => what);
    store.log.length = 0;
    await chrome.tabs.update(id, { url: 'https://example.com/?' + Math.random() });
    await pause(1000);
    const heard = store.log.filter(([tab]) => tab === String(id)).map(([, what]) => what);
    store.moves.length = 0;
    return (heard.length === 0 ? 'SILENT' : heard.join(',')) + ' | element ' + (view ? store.id(view) : 'none') + ' | moves ' + (moves.join(' ') || 'none');
  };
`;

/** Throwaway probe of issue 742: each move of the tab bar on a fresh tab, then a navigation of that tab. */
export const MOVES_SOURCE = `(async () => {
  ${HELPERS}
  const POSITION = 'vivaldi.tabs.bar.position';
  const NARROW = 'vivaldi.tabs.bar.expand_on_hover';
  const get = (path) => new Promise((resolve) => vivaldi.prefs.get(path, (result) => resolve(result.value)));
  const set = async (path, value) => { vivaldi.prefs.set({ path, value }); await pause(450); };
  const original = await get(POSITION);
  const narrow = await get(NARROW);
  const [start] = await chrome.tabs.query({ active: true, currentWindow: true });
  const through = (...places) => async () => { for (const place of [...places, original]) await set(POSITION, place); };
  const steps = {
    control: async () => pause(700),
    right: through('right'),
    top: through('top'),
    bottom: through('bottom'),
    narrow: async () => { await set(NARROW, !narrow); await set(NARROW, narrow); },
    all: through('right', 'top', 'bottom'),
  };
  const lines = ['position ' + original];
  for (const [name, step] of Object.entries(steps)) {
    try {
      const tab = await chrome.tabs.create({ url: 'https://example.com/', active: true });
      await pause(1000);
      store.moves.length = 0;
      await step();
      lines.push(name + ': ' + (await check(tab.id)));
      await chrome.tabs.remove(tab.id);
    } catch (error) { lines.push(name + ': error ' + error); }
  }
  await chrome.tabs.update(start.id, { active: true });
  return lines.join(' ## ');
})()`;

/**
 * Throwaway probe of issue 742: navigates the active tab and tells what its webview says.
 *
 * @param driver The lab driver.
 * @returns The events heard, or SILENT.
 */
export async function activeTabVoice(driver: Driver): Promise<string> {
  return driver.evaluate<string>(`(async () => {
    ${HELPERS}
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    return tab.id + ' ' + (await check(tab.id));
  })()`).catch((error: unknown) => `unreadable: ${String(error)}`);
}
