import type { Driver } from '../Driver.js';

const SOURCE = `(async () => {
  if (!window.sslTrace) {
    const trace = { log: [], ids: new WeakMap(), next: 1, start: performance.now() };
    window.sslTrace = trace;
    trace.id = (node) => {
      if (!node) return 'none';
      if (!trace.ids.has(node)) trace.ids.set(node, trace.next++);
      return 'w' + trace.ids.get(node);
    };
    for (const name of ['loadstart', 'loadcommit', 'loadabort', 'loadstop', 'sslstatechanged', 'exit', 'responsive', 'unresponsive']) {
      document.addEventListener(name, (event) => {
        if (event.target?.localName !== 'webview' || event.isTopLevel === false) return;
        const what = name === 'sslstatechanged' ? 'SSL=' + event.SSLState : name;
        const more = event.reason || (event.url ? event.url.replace(/^(.{0,60}).*$/, '$1') : '');
        trace.log.push([Math.round(performance.now() - trace.start), trace.id(event.target), event.target.getAttribute('tab_id'), what, more].join(' ').trim());
      }, true);
    }
  }
  const trace = window.sslTrace;
  const tabs = (await chrome.tabs.query({ currentWindow: true })).sort((a, b) => a.id - b.id);
  const props = [...document.querySelectorAll('.SiteInfoButton')].map((node) => {
    let fiber = node[Object.keys(node).find((name) => name.startsWith('__reactFiber'))];
    while (fiber && !(fiber.memoizedProps && 'sslState' in fiber.memoizedProps)) fiber = fiber.return;
    const { sslState, isLoading, pageId, url } = fiber?.memoizedProps ?? {};
    return [sslState, isLoading ? 'loading' : 'idle', pageId, url].join(' ');
  });
  const views = [...document.querySelectorAll('webview[tab_id]')].map((node) => trace.id(node) + ':' + node.getAttribute('tab_id'));
  return JSON.stringify({ tab: [tabs[0].id, tabs[0].url, tabs[0].status].join(' '), tabs: tabs.length, props, views, log: trace.log.splice(0) });
})()`;

/**
 * Throwaway probe of issue 742: the state of the site badge and the events of the webviews since the last call.
 *
 * @param driver The lab driver.
 * @returns The reading as JSON, or the reason it could not be made.
 */
export async function sslTrace(driver: Driver): Promise<string> {
  return driver.evaluate<string>(SOURCE).catch((error: unknown) => `unreadable: ${String(error)}`);
}
