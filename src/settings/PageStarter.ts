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
import { ResourceLoader } from '../core/boot/ResourceLoader.js';
import { SkinChoice } from '../modules/sidebarlook/SkinChoice.js';
import { TextCopier } from '../shared/clipboard/TextCopier.js';
import { ArcImportFactory } from './arcimport/ArcImportFactory.js';
import { BridgeCaller } from './BridgeCaller.js';
import { FeatureCatalog } from './FeatureCatalog.js';
import { SettingsApp } from './SettingsApp.js';
import { SettingsChoices } from './SettingsChoices.js';
import { SettingsRegistry } from './SettingsRegistry.js';
import { SettingsSearch } from './SettingsSearch.js';
import { SettingsTabs } from './SettingsTabs.js';
import { ArcImportSection } from './sections/ArcImportSection.js';
import { FeaturesSection } from './sections/FeaturesSection.js';
import { IconSection } from './sections/IconSection.js';
import { ThemesSection } from './sections/ThemesSection.js';
import { TroubleshootingSection } from './sections/TroubleshootingSection.js';
import { StoredDiagnostic } from './StoredDiagnostic.js';
import type { PageAddress } from './PageAddress.js';
import type { SettingsSection } from './SettingsSection.js';
import { CurrentLayout } from './look/CurrentLayout.js';
import type { PageLook } from './look/PageLook.js';
import type { SettingsServices } from './SettingsServices.js';
import { WavesSection } from './sections/WavesSection.js';
import { WebsiteAppearanceSection } from './sections/WebsiteAppearanceSection.js';
import { WavesClient } from './WavesClient.js';
import { WindowColorsClient } from './WindowColorsClient.js';
import { WindowPrefsClient } from './WindowPrefsClient.js';
import { WorkspaceIconOption } from './sections/WorkspaceIconOption.js';

export const MISSING_TEXT = 'VivArcDi Settings needs chrome.storage and vivaldi.prefs, which this page does not have. See the console.';

/** The globals of the page that the settings depend on. */
export interface PageGlobals {
  readonly chrome?: ChromeApi | undefined;
  readonly vivaldi?: { readonly prefs?: PrefsApi | undefined } | undefined;
}

/** The elements of `settings.html` that the page fills. */
export interface PagePlaces {
  readonly nav: HTMLElement;
  readonly main: HTMLElement;
  /** Receives the search field. */
  readonly search: HTMLElement;
  /** Names the section to open. */
  readonly address: PageAddress;
}

export class PageStarter {
  #globals: PageGlobals;
  #nav: HTMLElement;
  #main: HTMLElement;
  #search: HTMLElement;
  #address: PageAddress;
  #look: PageLook;
  #logger: Logger;

  /**
   * The composition root of the settings page: tests that Vivaldi's APIs reach this page, builds
   * the services the sections share and draws the page.
   *
   * @param globals `chrome` and `vivaldi` of the page.
   * @param places The tab list, the content element, the host of the search and the address of the page.
   * @param look Paints the page with the colors of its window.
   * @param logger The page logger.
   */
  constructor(globals: PageGlobals, { nav, main, search, address }: PagePlaces, look: PageLook, logger: Logger) {
    this.#globals = globals;
    this.#nav = nav;
    this.#main = main;
    this.#search = search;
    this.#address = address;
    this.#look = look;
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
      this.#look.start(null);
      this.#message(MISSING_TEXT);
      return;
    }
    const caller = BridgeCaller.over(chrome.runtime);
    this.#look.start(caller === null ? null : new WindowColorsClient(caller));
    const document = this.#main.ownerDocument;
    const services = await this.#services(chrome, vivaldi.prefs, document);
    const registry = new SettingsRegistry(this.#logger.child('registry'));
    this.#register(registry, document, caller, this.#arcImport(chrome, document, services, caller));
    const tabs = new SettingsTabs(this.#nav, this.#main, this.#address);
    new SettingsApp(document, tabs, registry, services).start();
    const search = new SettingsSearch({ host: this.#search, main: this.#main, panels: tabs.panels });
    tabs.start(() => search.clear());
  }

  #register(registry: SettingsRegistry, document: Document, caller: BridgeCaller | null, arcImport: ArcImportSection): void {
    const windowPrefs = caller === null ? null : new WindowPrefsClient(caller);
    const copier = TextCopier.for(document, document.defaultView?.navigator.clipboard);
    const layout = new CurrentLayout();
    registry.register(new ThemesSection(layout));
    registry.expect({ tab: 'look', arrives: this.#tabBar(caller, windowPrefs, layout) });
    registry.register(new WebsiteAppearanceSection(windowPrefs, layout));
    registry.register(new IconSection(copier));
    registry.register(new FeaturesSection(new FeatureCatalog(this.#payload(document))));
    registry.register(arcImport);
    registry.register(new TroubleshootingSection(copier));
  }

  async #tabBar(caller: BridgeCaller | null, windowPrefs: WindowPrefsClient | null, layout: CurrentLayout): Promise<SettingsSection | null> {
    const client = caller === null ? null : new WavesClient(caller);
    const option = windowPrefs === null ? null : new WorkspaceIconOption(windowPrefs);
    if (client === null || !(await client.available().catch(() => false))) {
      return option;
    }
    layout.follow(client).catch((error: unknown) => this.#logger.warn('the current tab bar layout is not known', error));
    return new WavesSection(client, option);
  }

  #arcImport(chrome: ChromeApi, document: Document, services: SettingsServices, caller: BridgeCaller | null): ArcImportSection {
    return new ArcImportSection(ArcImportFactory.create(chrome, this.#payload(document), services, caller), document.defaultView?.navigator.platform ?? '');
  }

  #payload(document: Document): ResourceLoader {
    return new ResourceLoader(new URL('../', document.baseURI));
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
      diagnostic: new StoredDiagnostic(storage),
      storage,
      skin: SkinChoice.of(storage, this.#logger),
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
