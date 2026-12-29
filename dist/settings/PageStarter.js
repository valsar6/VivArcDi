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
import { ArcImportSection } from "./sections/ArcImportSection.js";
import { FeaturesSection } from "./sections/FeaturesSection.js";
import { IconSection } from "./sections/IconSection.js";
import { ThemesSection } from "./sections/ThemesSection.js";
import { TroubleshootingSection } from "./sections/TroubleshootingSection.js";
import { StoredDiagnostic } from "./StoredDiagnostic.js";
import { WavesSection } from "./sections/WavesSection.js";
import { WebsiteAppearanceSection } from "./sections/WebsiteAppearanceSection.js";
import { WavesClient } from "./WavesClient.js";
import { WindowPrefsClient } from "./WindowPrefsClient.js";
import { WorkspaceIconOption } from "./sections/WorkspaceIconOption.js";
const MISSING_TEXT = "VivArcDi Settings needs chrome.storage and vivaldi.prefs, which this page does not have. See the console.";
class PageStarter {
  #globals;
  #nav;
  #main;
  #logger;
  /**
   * The composition root of the settings page: tests that Vivaldi's APIs reach this page, builds
   * the services the sections share and draws the page.
   *
   * @param globals `chrome` and `vivaldi` of the page.
   * @param nav The navigation element of the page.
   * @param main The content element of the page.
   * @param logger The page logger.
   */
  constructor(globals, nav, main, logger) {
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
  async start() {
    const { chrome, vivaldi } = this.#globals;
    if (chrome?.storage?.local === void 0 || vivaldi?.prefs === void 0) {
      this.#logger.error("chrome.storage or vivaldi.prefs is missing in the settings page: the sections are not drawn");
      this.#message(MISSING_TEXT);
      return;
    }
    const document = this.#main.ownerDocument;
    const services = await this.#services(chrome, vivaldi.prefs, document);
    const registry = new SettingsRegistry(this.#logger.child("registry"));
    const caller = BridgeCaller.over(chrome.runtime);
    const windowPrefs = caller === null ? null : new WindowPrefsClient(caller);
    this.#register(registry, document, windowPrefs, this.#arcImport(chrome, document, services, caller));
    await this.#registerWaves(registry, caller, windowPrefs);
    new SettingsApp(this.#nav, this.#main, registry, services).start();
  }
  async #registerWaves(registry, caller, windowPrefs) {
    const client = caller === null ? null : new WavesClient(caller);
    const option = windowPrefs === null ? null : new WorkspaceIconOption(windowPrefs);
    if (client !== null && await client.available().catch(() => false)) {
      registry.register(new WavesSection(client, option));
    } else if (option !== null) {
      registry.register(option);
    }
  }
  #register(registry, document, windowPrefs, arcImport) {
    const copier = TextCopier.for(document, document.defaultView?.navigator.clipboard);
    const sections = [
      new ThemesSection(),
      new WebsiteAppearanceSection(windowPrefs),
      new FeaturesSection(new FeatureCatalog(this.#payload(document))),
      arcImport,
      new IconSection(copier),
      new TroubleshootingSection(copier)
    ];
    sections.forEach((section) => registry.register(section));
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
