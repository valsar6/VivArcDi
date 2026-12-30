import { quoteForJavaScriptSource } from './JavaScriptSource.js';

/** The page of the first tab of the lab. A tab created without an address opens `chrome://newtab/` instead. */
export const START_PAGE = 'chrome://vivaldi-webui/startpage';

/**
 * Shows the workspace of the oldest tab and opens a new tab there, in the background: a start page that
 * loads in the active tab takes the keyboard at a moment nobody can wait for.
 */
export const OPEN_FRESH_TAB = `(async () => {
  const workspaceOf = (tab) => JSON.parse(tab.vivExtData || '{}').workspaceId;
  const [oldest] = (await chrome.tabs.query({ currentWindow: true })).sort((a, b) => a.id - b.id);
  await chrome.tabs.update(oldest.id, { active: true });
  const { id } = await chrome.tabs.create({ url: ${quoteForJavaScriptSource(START_PAGE)}, active: false });
  const created = await chrome.tabs.get(id);
  if (workspaceOf(created) !== workspaceOf(oldest)) {
    const data = { ...JSON.parse(created.vivExtData || '{}'), workspaceId: workspaceOf(oldest) };
    await chrome.tabs.update(id, { vivExtData: JSON.stringify(data) });
  }
  return id;
})()`;

/**
 * Activates a tab and closes all the others. A tab that lived through a move of the tab bar from the right
 * to the left sends no more webview events (issue 742), so no tab of an earlier scenario is kept.
 *
 * @param id The tab to keep, already loaded.
 * @returns The JavaScript to evaluate in window.html; it gives a selector of the rows of the closed tabs, which
 * stay in the tab bar for a moment, or null when no tab was closed.
 */
export const keepOnlyTabSource = (id: number): string => `(async () => {
  await chrome.tabs.update(${id}, { active: true });
  const others = (await chrome.tabs.query({ currentWindow: true })).filter((tab) => tab.id !== ${id});
  await chrome.tabs.remove(others.map((tab) => tab.id));
  return others.map((tab) => '[data-id="tab-' + tab.id + '"]').join(', ') || null;
})()`;
