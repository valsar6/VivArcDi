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
import { ArcImportSection } from './sections/ArcImportSection.js';
import { FeaturesSection } from './sections/FeaturesSection.js';
import { IconSection } from './sections/IconSection.js';
import { ThemesSection } from './sections/ThemesSection.js';
import { TroubleshootingSection } from './sections/TroubleshootingSection.js';
import { StoredDiagnostic } from './StoredDiagnostic.js';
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
}

export class PageStarter {
  #globals: PageGlobals;
  #nav: HTMLElement;
  #main: HTMLElement;
  #look: PageLook;
  #logger: Logger;

  /**
   * The composition root of the settings page: tests that Vivaldi's APIs reach this page, builds
   * the services the sections share and draws the page.
   *
   * @param globals `chrome` and `vivaldi` of the page.
   * @param places The navigation and the content element of the page.
   * @param look Paints the page with the colors of its window.
   * @param logger The page logger.
   */
  constructor(globals: PageGlobals, { nav, main }: PagePlaces, look: PageLook, logger: Logger) {
    this.#globals = globals;
    this.#nav = nav;
    this.#main = main;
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
    const windowPrefs = caller === null ? null : new WindowPrefsClient(caller);
    this.#register(registry, document, windowPrefs, this.#arcImport(chrome, document, services, caller));
    await this.#registerWaves(registry, caller, windowPrefs);
    new SettingsApp(this.#nav, this.#main, registry, services).start();
  }

  async #registerWaves(registry: SettingsRegistry, caller: BridgeCaller | null, windowPrefs: WindowPrefsClient | null): Promise<void> {
    const client = caller === null ? null : new WavesClient(caller);
    const option = windowPrefs === null ? null : new WorkspaceIconOption(windowPrefs);
    if (client !== null && (await client.available().catch(() => false))) {
      registry.register(new WavesSection(client, option));
    } else if (option !== null) {
      registry.register(option);
    }
  }

  #register(registry: SettingsRegistry, document: Document, windowPrefs: WindowPrefsClient | null, arcImport: ArcImportSection): void {
    const copier = TextCopier.for(document, document.defaultView?.navigator.clipboard);
    const sections = [
      new ThemesSection(),
      new WebsiteAppearanceSection(windowPrefs),
      new FeaturesSection(new FeatureCatalog(this.#payload(document))),
      arcImport,
      new IconSection(copier),
      new TroubleshootingSection(copier),
    ];
    sections.forEach((section) => registry.register(section));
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
