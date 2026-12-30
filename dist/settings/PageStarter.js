import { GuardedStorage } from "../core/boot/GuardedStorage.js";
import { NoticedStorage } from "../core/boot/NoticedStorage.js";
import { BrowserPrefs } from "../core/browser/BrowserPrefs.js";
import { BrowserRuntime } from "../core/browser/BrowserRuntime.js";
import { PersistentStorage } from "../core/browser/PersistentStorage.js";
import { Notices, NOTICE_MS } from "../core/dom/Notices.js";
import { Toast } from "../core/dom/Toast.js";
import { ResourceLoader } from "../core/boot/ResourceLoader.js";
import { SkinChoice } from "../modules/sidebarlook/SkinChoice.js";
import { TextCopier } from "../shared/clipboard/TextCopier.js";
import { ArcImportFactory } from "./arcimport/ArcImportFactory.js";
import { BridgeCaller } from "./BridgeCaller.js";
import { FeatureCatalog } from "./FeatureCatalog.js";
import { SettingsApp } from "./SettingsApp.js";
import { SettingsChoices } from "./SettingsChoices.js";
import { SettingsRegistry } from "./SettingsRegistry.js";
import { SettingsSearch } from "./SettingsSearch.js";
import { SettingsTabs } from "./SettingsTabs.js";
import { ArcImportSection } from "./sections/ArcImportSection.js";
import { FeaturesSection } from "./sections/FeaturesSection.js";
import { IconSection } from "./sections/IconSection.js";
import { ThemesSection } from "./sections/ThemesSection.js";
import { TroubleshootingSection } from "./sections/TroubleshootingSection.js";
import { StoredDiagnostic } from "./StoredDiagnostic.js";
import { CurrentLayout } from "./look/CurrentLayout.js";
import { WavesSection } from "./sections/WavesSection.js";
import { WebsiteAppearanceSection } from "./sections/WebsiteAppearanceSection.js";
import { WavesClient } from "./WavesClient.js";
import { WindowColorsClient } from "./WindowColorsClient.js";
import { WindowPrefsClient } from "./WindowPrefsClient.js";
import { WorkspaceIconOption } from "./sections/WorkspaceIconOption.js";
const MISSING_TEXT = "VivArcDi Settings needs chrome.storage and vivaldi.prefs, which this page does not have. See the console.";
class PageStarter {
  #globals;
  #nav;
  #main;
  #search;
  #address;
  #look;
  #logger;
  /**
   * The composition root of the settings page: tests that Vivaldi's APIs reach this page, builds
   * the services the sections share and draws the page.
   *
   * @param globals `chrome` and `vivaldi` of the page.
   * @param places The tab list, the content element, the host of the search and the address of the page.
   * @param look Paints the page with the colors of its window.
   * @param logger The page logger.
   */
  constructor(globals, { nav, main, search, address }, look, logger) {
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
  async start() {
    const { chrome, vivaldi } = this.#globals;
    if (chrome?.storage?.local === void 0 || vivaldi?.prefs === void 0) {
      this.#logger.error("chrome.storage or vivaldi.prefs is missing in the settings page: the sections are not drawn");
      this.#look.start(null);
      this.#message(MISSING_TEXT);
      return;
    }
    const caller = BridgeCaller.over(chrome.runtime);
    this.#look.start(caller === null ? null : new WindowColorsClient(caller));
    const document = this.#main.ownerDocument;
    const services = await this.#services(chrome, vivaldi.prefs, document);
    const registry = new SettingsRegistry(this.#logger.child("registry"));
    this.#register(registry, document, caller, this.#arcImport(chrome, document, services, caller));
    const tabs = new SettingsTabs(this.#nav, this.#main, this.#address);
    new SettingsApp(document, tabs, registry, services).start();
    const search = new SettingsSearch({ host: this.#search, main: this.#main, panels: tabs.panels });
    tabs.start(() => search.clear());
  }
  #register(registry, document, caller, arcImport) {
    const windowPrefs = caller === null ? null : new WindowPrefsClient(caller);
    const copier = TextCopier.for(document, document.defaultView?.navigator.clipboard);
    const layout = new CurrentLayout();
    registry.register(new ThemesSection(layout));
    registry.expect({ tab: "look", arrives: this.#tabBar(caller, windowPrefs, layout) });
    registry.register(new WebsiteAppearanceSection(windowPrefs, layout));
    registry.register(new IconSection(copier));
    registry.register(new FeaturesSection(new FeatureCatalog(this.#payload(document))));
    registry.register(arcImport);
    registry.register(new TroubleshootingSection(copier));
  }
  async #tabBar(caller, windowPrefs, layout) {
    const client = caller === null ? null : new WavesClient(caller);
    const option = windowPrefs === null ? null : new WorkspaceIconOption(windowPrefs);
    if (client === null || !await client.available().catch(() => false)) {
      return option;
    }
    layout.follow(client).catch((error) => this.#logger.warn("the current tab bar layout is not known", error));
    return new WavesSection(client, option);
  }
  #arcImport(chrome, document, services, caller) {
    return new ArcImportSection(ArcImportFactory.create(chrome, this.#payload(document), services, caller), document.defaultView?.navigator.platform ?? "");
  }
  #payload(document) {
    return new ResourceLoader(new URL("../", document.baseURI));
  }
  async #services(chrome, prefs, document) {
    const notices = new Notices(new Toast({ document, parent: document.body, durationMs: NOTICE_MS }));
    const noticed = new NoticedStorage(await PersistentStorage.open(document, chrome, this.#logger.child("storage")), notices);
    noticed.announce();
    const storage = new GuardedStorage(noticed, notices, this.#logger.child("storage"));
    const priv = await this.#isPrivate(new BrowserRuntime(chrome));
    return {
      choices: new SettingsChoices(storage, priv),
      prefs: new BrowserPrefs(prefs),
      diagnostic: new StoredDiagnostic(storage),
      storage,
      skin: SkinChoice.of(storage, this.#logger),
      priv,
      logger: this.#logger
    };
  }
  async #isPrivate(runtime) {
    try {
      return await runtime.isPrivateWindow();
    } catch (error) {
      this.#logger.warn("Cannot tell if this is a private window, treating it as a normal window", error);
      return false;
    }
  }
  #message(text) {
    const note = this.#main.ownerDocument.createElement("p");
    note.textContent = text;
    this.#nav.replaceChildren();
    this.#main.replaceChildren(note);
  }
}
export {
  MISSING_TEXT,
  PageStarter
};
