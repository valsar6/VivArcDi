import { BookmarkWriter } from '../browser/bookmarks/BookmarkWriter.js';
import { BrowserBookmarks } from '../browser/bookmarks/BrowserBookmarks.js';
import { BrowserExtensions } from '../browser/BrowserExtensions.js';
import { BrowserHistory } from '../browser/BrowserHistory.js';
import { BrowserPageTools } from '../browser/BrowserPageTools.js';
import { BrowserPrefs } from '../browser/BrowserPrefs.js';
import type { PrefsApi } from '../browser/BrowserPrefs.js';
import { BrowserRuntime } from '../browser/BrowserRuntime.js';
import { BrowserSearch } from '../browser/BrowserSearch.js';
import { BrowserSiteSettings } from '../browser/BrowserSiteSettings.js';
import { BrowserTabs } from '../browser/BrowserTabs.js';
import type { ChromeApi } from '../browser/BrowserTabs.js';
import { BrowserWindows } from '../browser/BrowserWindows.js';
import type { Logger } from '../support/Logger.js';
import type { ModuleServices } from './ModuleStarter.js';

export class BrowserApis {
  /**
   * @param chromeApi The global `chrome` object, or undefined where it does not exist.
   * @param logger The application logger.
   * @returns The wrappers of the browser apis of the running window.
   */
  public static fromGlobals(chromeApi: ChromeApi | undefined, logger: Logger): Omit<ModuleServices, 'document' | 'payload'> {
    return {
      tabs: new BrowserTabs(chromeApi),
      bookmarks: new BrowserBookmarks(chromeApi),
      bookmarkWriter: new BookmarkWriter(chromeApi),
      runtime: new BrowserRuntime(chromeApi),
      windows: new BrowserWindows(chromeApi),
      search: new BrowserSearch(chromeApi),
      history: new BrowserHistory(chromeApi),
      prefs: new BrowserPrefs(BrowserApis.#prefsApi(chromeApi)),
      extensions: BrowserExtensions.fromGlobals(chromeApi),
      pageTools: BrowserPageTools.fromGlobals(chromeApi),
      siteSettings: BrowserSiteSettings.fromGlobals(chromeApi, logger.child('site-settings')),
    };
  }

  static #prefsApi(chromeApi: ChromeApi | undefined): PrefsApi | undefined {
    const vivaldi = (globalThis as { vivaldi?: { prefs?: PrefsApi } }).vivaldi;
    return vivaldi?.prefs ?? chromeApi?.vivaldiPrivate?.prefs;
  }
}
