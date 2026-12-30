/** Throwaway probe of issue 742: on Vivaldi without the payload, does the way back to the left reload the pages, and what does the site badge say afterwards. */
export const STOCK_RELOAD_SOURCE = `(async () => {
  const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const POSITION = 'vivaldi.tabs.bar.position';
  const view = (id) => document.querySelector('webview[tab_id="' + id + '"]');
  const born = (id) => new Promise((resolve) => {
    setTimeout(() => resolve('no answer'), 1500);
    try { view(id).executeScript({ code: 'performance.timeOrigin + " typed=" + document.title' }, (result) => resolve(String(result) + ' ' + (chrome.runtime.lastError?.message ?? ''))); } catch (error) { resolve('threw ' + error); }
  });
  const badge = () => [...document.querySelectorAll('.SiteInfoButton')].map((node) => {
    let fiber = node[Object.keys(node).find((name) => name.startsWith('__reactFiber'))];
    while (fiber && !(fiber.memoizedProps && 'sslState' in fiber.memoizedProps)) fiber = fiber.return;
    return fiber?.memoizedProps?.sslState + ' "' + node.textContent + '" ' + fiber?.memoizedProps?.url;
  }).join(' + ') || 'no badge';
  const lines = ['payload in the window: ' + Boolean(document.querySelector('[class*="vivarcdi"], [data-vivarcdi], link[href*="vivarcdi"]'))];
  const back = await chrome.tabs.create({ url: 'https://example.com/?back', active: true }); await pause(1200);
  const front = await chrome.tabs.create({ url: 'https://example.com/?front', active: true }); await pause(1200);
  for (const id of [back.id, front.id]) view(id).executeScript({ code: 'document.title = "marked"' });
  await pause(200);
  const both = async (mark) => lines.push(mark + ': front ' + (await born(front.id)) + ' ; back ' + (await born(back.id)) + ' ; badge ' + badge());
  await both('before');
  for (const position of ['right', 'left']) { vivaldi.prefs.set({ path: POSITION, value: position }); await pause(1500); await both(position); }
  await chrome.tabs.update(front.id, { url: 'http://neverssl.com/' }); await pause(3500);
  lines.push('http page in the silent tab: ' + (await chrome.tabs.get(front.id)).url + ' badge ' + badge());
  const fresh = await chrome.tabs.create({ url: 'http://neverssl.com/', active: true }); await pause(3500);
  lines.push('http page in a new tab: ' + (await chrome.tabs.get(fresh.id)).url + ' badge ' + badge());
  await chrome.tabs.remove([back.id, front.id, fresh.id]);
  return lines.join(' ## ');
})()`;
