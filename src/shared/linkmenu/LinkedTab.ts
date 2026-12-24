import type { BrowserTabs } from '../../core/browser/BrowserTabs.js';
import { TabData } from '../../core/tabs/TabData.js';

export class LinkedTab {
  #tabs: Pick<BrowserTabs, 'query'>;
  #shown: () => string | null;

  /**
   * Finds the open tab of a saved link: the one the link opened, linked to its bookmark.
   *
   * @param tabs The tabs API.
   * @param shown The workspace Vivaldi shows; null when it shows none.
   */
  constructor(tabs: Pick<BrowserTabs, 'query'>, shown: () => string | null) {
    this.#tabs = tabs;
    this.#shown = shown;
  }

  /**
   * @param linkId The bookmark id of the link.
   * @returns Its tab in the current window that is visible in the shown workspace, the most
   * recently accessed first; undefined when the link has none.
   */
  public async of(linkId: string): Promise<chrome.tabs.Tab | undefined> {
    const tabs = await this.#tabs.query({ currentWindow: true });
    const shown = this.#shown();
    const candidates = tabs.filter((tab) => TabData.ownOf(tab).bookmarkId === linkId && TabData.visibleIn(tab, shown));
    return candidates.sort((first, second) => (second.lastAccessed ?? 0) - (first.lastAccessed ?? 0))[0];
  }
}
