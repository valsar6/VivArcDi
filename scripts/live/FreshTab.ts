import { quoteForJavaScriptSource } from './JavaScriptSource.js';

/** The page of the first tab of the lab. A tab created without an address opens `chrome://newtab/` instead. */
export const START_PAGE = 'chrome://vivaldi-webui/startpage';

/**
 * Opens a new active tab in the workspace of the oldest tab, then closes all the others. A tab that lived
 * through a move of the tab bar from the right to the left sends no more webview events (issue 742), so no
 * tab is kept.
 */
export const FRESH_TAB_SOURCE = `(async () => {
  const workspaceOf = (tab) => JSON.parse(tab.vivExtData || '{}').workspaceId;
  const old = (await chrome.tabs.query({ currentWindow: true })).sort((a, b) => a.id - b.id);
  await chrome.tabs.update(old[0].id, { active: true });
  const { id } = await chrome.tabs.create({ url: ${quoteForJavaScriptSource(START_PAGE)}, active: true });
  const created = await chrome.tabs.get(id);
  if (workspaceOf(created) !== workspaceOf(old[0])) {
    const data = { ...JSON.parse(created.vivExtData || '{}'), workspaceId: workspaceOf(old[0]) };
    await chrome.tabs.update(id, { vivExtData: JSON.stringify(data) });
  }
  await chrome.tabs.remove(old.map((tab) => tab.id));
  return id;
})()`;
