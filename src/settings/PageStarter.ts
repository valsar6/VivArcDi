import { GuardedStorage } from '../core/boot/GuardedStorage.js';
import { NoticedStorage } from '../core/boot/NoticedStorage.js';
import { BrowserPrefs } from '../core/browser/BrowserPrefs.js';
import type { PrefsApi } from '../core/browser/BrowserPrefs.js';
import { BrowserRuntime } from '../core/browser/BrowserRuntime.js';
import type { ChromeApi } from '../core/browser/BrowserTabs.js';
import { PersistentStorage } from '../core/browser/PersistentStorage.js';
import { Notices, NOTICE_MS } from '../core/dom/Notices.js';
import { Toast } from '../core/dom/Toast.js';
import type { Logger } from '../core/support/Logger.js';
import { BridgeCaller } from './BridgeCaller.js';
import { SettingsApp } from './SettingsApp.js';
import { SettingsChoices } from './SettingsChoices.js';
import { SettingsRegistry } from './SettingsRegistry.js';
import type { SettingsServices } from './SettingsServices.js';
import { WavesSection } from './sections/WavesSection.js';
import { WavesClient } from './WavesClient.js';

export const MISSING_TEXT = 'VivArcDi Settings needs chrome.storage and vivaldi.prefs, which this page does not have. See the console.';

const DIAGNOSTIC_KEY = 'vivarcdi.diagnostic';

/** The globals of the page that the settings depend on. */
export interface PageGlobals {
  readonly chrome?: ChromeApi | undefined;
  readonly vivaldi?: { readonly prefs?: PrefsApi | undefined } | undefined;
}

export class PageStarter {
  #globals: PageGlobals;
  #nav: HTMLElement;
  #main: HTMLElement;
  #logger: Logger;

  /**
   * The composition root of the settings page: tests that Vivaldi's APIs reach this page, builds
   * the services the sections share and draws the page.
   *
   * @param globals `chrome` and `vivaldi` of the page.
   * @param nav The navigation element of the page.
   * @param main The content element of the page.
   * @param logger The page logger.
   */
  constructor(globals: PageGlobals, nav: HTMLElement, main: HTMLElement, logger: Logger) {
    this.#globals = globals;
    this.#nav = nav;
    this.#main = main;
    this.#logger = logger;
  }

  /**
   * Draws the sections, or one message when `chrome.storage` or `vivaldi.prefs` is missing.
   *
   * @returns Resolves when the page is drawn; never rejects for a missing API.
   */
  public async start(): Promise<void> {
    const { chrome, vivaldi } = this.#globals;
    if (chrome?.storage?.local === undefined || vivaldi?.prefs === undefined) {
      this.#logger.error('chrome.storage or vivaldi.prefs is missing in the settings page: the sections are not drawn');
      this.#message(MISSING_TEXT);
      return;
    }
    const document = this.#main.ownerDocument;
    const services = await this.#services(chrome, vivaldi.prefs, document);
    const registry = new SettingsRegistry(this.#logger.child('registry'));
    await this.#registerWaves(registry, chrome);
    new SettingsApp(this.#nav, this.#main, registry, services).start();
  }

  async #registerWaves(registry: SettingsRegistry, chrome: ChromeApi): Promise<void> {
    const caller = BridgeCaller.over(chrome.runtime);
    const client = caller === null ? null : new WavesClient(caller);
    if (client !== null && (await client.available().catch(() => false))) {
      registry.register(new WavesSection(client));
    }
  }

  async #services(chrome: ChromeApi, prefs: PrefsApi, document: Document): Promise<SettingsServices> {
    const notices = new Notices(new Toast({ document, parent: document.body, durationMs: NOTICE_MS }));
    const noticed = new NoticedStorage(await PersistentStorage.open(document, chrome, this.#logger.child('storage')), notices);
    noticed.announce();
    const storage = new GuardedStorage(noticed, notices, this.#logger.child('storage'));
    const priv = await this.#isPrivate(new BrowserRuntime(chrome));
    return {
      choices: new SettingsChoices(storage, priv),
      prefs: new BrowserPrefs(prefs),
      diagnostic: { read: (): Promise<string | undefined> => Promise.resolve(storage.getItem(DIAGNOSTIC_KEY) ?? undefined) },
      priv,
      logger: this.#logger,
    };
  }

  async #isPrivate(runtime: BrowserRuntime): Promise<boolean> {
    try {
      return await runtime.isPrivateWindow();
    } catch (error) {
      this.#logger.warn('Cannot tell if this is a private window, treating it as a normal window', error);
      return false;
    }
  }

  #message(text: string): void {
    const note = this.#main.ownerDocument.createElement('p');
    note.textContent = text;
    this.#nav.replaceChildren();
    this.#main.replaceChildren(note);
  }
}
