import { BookmarkWriter } from "../browser/bookmarks/BookmarkWriter.js";
import { BrowserBookmarks } from "../browser/bookmarks/BrowserBookmarks.js";
import { BrowserExtensions } from "../browser/BrowserExtensions.js";
import { BrowserPrefs } from "../browser/BrowserPrefs.js";
import { BrowserRuntime } from "../browser/BrowserRuntime.js";
import { BrowserHistory } from "../browser/BrowserHistory.js";
import { BrowserSearch } from "../browser/BrowserSearch.js";
import { BrowserTabs } from "../browser/BrowserTabs.js";
import { BrowserWindows } from "../browser/BrowserWindows.js";
import { ActiveWorkspace } from "../workspaces/ActiveWorkspace.js";
import { WorkspaceNames } from "../workspaces/WorkspaceNames.js";
import { BootReport } from "./BootReport.js";
import { BootDiagnostic } from "./BootDiagnostic.js";
import { NO_OVERRIDES } from "./ModuleOverrides.js";
import { Logger } from "../support/Logger.js";
import { ModuleStarter } from "./ModuleStarter.js";
import { ModuleSettings } from "./ModuleSettings.js";
import { PersistentStorage } from "../browser/PersistentStorage.js";
import { WindowKind } from "./WindowKind.js";
import { WindowServices } from "./WindowServices.js";
import { ResourceLoader } from "./ResourceLoader.js";
import { SelectorCatalog } from "../dom/SelectorCatalog.js";
import { StyleInjector } from "./StyleInjector.js";
import { UiReadiness } from "./UiReadiness.js";
const WORKSPACE_TABS = "the workspace cannot follow the tabs";
class VivArcDi {
  #loader;
  #registry;
  #logger;
  #document;
  #kind;
  #overrides;
  #storage;
  #tabs;
  #notices = null;
  #styles;
  #starter;
  #workspaces;
  #activeWorkspace;
  #started = [];
  /**
   * The application: reads the configuration, waits for Vivaldi's interface,
   * then injects stylesheets and starts the enabled modules.
   *
   * @param dependencies Everything the application collaborates with.
   */
  constructor({
    loader,
    registry,
    logger,
    document,
    tabs = new BrowserTabs(void 0),
    bookmarks = new BrowserBookmarks(void 0),
    bookmarkWriter = new BookmarkWriter(void 0),
    runtime = new BrowserRuntime(void 0),
    windows,
    search,
    history = new BrowserHistory(void 0),
    prefs = new BrowserPrefs(void 0),
    extensions,
    storage = new PersistentStorage(/* @__PURE__ */ new Map(), null, void 0, logger),
    overrides
  }) {
    this.#loader = loader;
    this.#registry = registry;
    this.#logger = logger;
    this.#document = document;
    this.#kind = new WindowKind(runtime, logger);
    this.#overrides = overrides;
    this.#storage = storage;
    this.#tabs = tabs;
    const workspaceLogger = logger.child("workspaces");
    this.#workspaces = new WorkspaceNames(prefs, () => void 0, workspaceLogger);
    this.#activeWorkspace = new ActiveWorkspace(tabs, workspaceLogger, (workspaceId) => !this.#workspaces.listed || this.#workspaces.has(workspaceId));
    this.#starter = ModuleStarter.of(
      { document, tabs, bookmarks, bookmarkWriter, runtime, history, prefs, windows, search, extensions, payload: loader },
      logger
    );
    this.#styles = new StyleInjector(document, loader);
  }
  /**
   * Creates the application with its default dependencies and starts it.
   * Startup errors are logged, never thrown, so Vivaldi keeps working.
   *
   * @param baseUrl URL of the payload folder, ending with a slash.
   * @param registry The modules the payload knows, built by the loader.
   * @param document The browser window document.
   * @param overrides Changes the module options of `config.json`; none by default.
   * @returns The application, started or failed.
   */
  static async boot(baseUrl, registry, document = globalThis.document, overrides = NO_OVERRIDES) {
    const chromeApi = globalThis.chrome;
    const logger = new Logger();
    const app = new VivArcDi({
      loader: new ResourceLoader(baseUrl),
      registry,
      logger,
      document,
      tabs: new BrowserTabs(chromeApi),
      bookmarks: new BrowserBookmarks(chromeApi),
      bookmarkWriter: new BookmarkWriter(chromeApi),
      runtime: new BrowserRuntime(chromeApi),
      windows: new BrowserWindows(chromeApi),
      search: new BrowserSearch(chromeApi),
      history: new BrowserHistory(chromeApi),
      prefs: new BrowserPrefs(VivArcDi.#prefsApi(chromeApi)),
      extensions: BrowserExtensions.fromGlobals(chromeApi),
      storage: await PersistentStorage.open(document, chromeApi, logger),
      overrides
    });
    await app.start();
    return app;
  }
  static #prefsApi(chromeApi) {
    const vivaldi = globalThis.vivaldi;
    return vivaldi?.prefs ?? chromeApi?.vivaldiPrivate?.prefs;
  }
  /**
   * @returns Ids of the modules that started successfully.
   */
  get startedModules() {
    return this.#started.map(({ id }) => id);
  }
  /**
   * Starts VivArcDi and logs one self-check summary. Never rejects: a failure is
   * logged as `Startup failed` and named in the summary, and a severe start shows one
   * notice. Does nothing beyond a
   * warning when no selector catalog fits the running Vivaldi.
   */
  async start() {
    const report = new BootReport(this.#logger.child("boot"));
    let outcome;
    try {
      outcome = await this.#run(report);
    } catch (error) {
      this.#logger.error("Startup failed", error);
      outcome = "failed";
    }
    const summary = report.summarize(outcome);
    report.notify(outcome, this.#notices);
    await BootDiagnostic.save(this.#storage, await this.#kind.isPrivate(), summary);
  }
  async #run(report) {
    const [config, build] = await Promise.all([
      this.#loader.json("config.json"),
      this.#loader.json("build.json")
    ]);
    report.useBuild(build);
    report.enter("selectors");
    const selectors = await SelectorCatalog.load(this.#loader, build.vivaldiVersion);
    report.useCatalog(selectors);
    if (selectors.version === null) {
      this.#logger.warn(`No selectors for Vivaldi ${build.vivaldiVersion}, staying inactive`);
      return "inactive";
    }
    report.enter("interface");
    await new UiReadiness(this.#document).waitFor(selectors.get("browser"));
    config.styles.forEach((path) => this.#styles.inject(path));
    const services = WindowServices.open(this.#document, selectors, this.#storage, this.#logger);
    this.#notices = services.notices;
    if (this.#tabs.available) {
      await this.#workspaces.start();
      await this.#activeWorkspace.start().catch((error) => this.#logger.warn(WORKSPACE_TABS, error));
    }
    report.enter("modules");
    const privateWindow = await this.#kind.isPrivate();
    const chosen = await (this.#overrides ?? NO_OVERRIDES).apply(services.storage, privateWindow, config.modules);
    const settings = ModuleSettings.check(chosen, this.#registry, this.#logger);
    const { modules, unknown, skipped } = this.#registry.createEnabled(chosen, privateWindow);
    report.skip(skipped.config, skipped.window);
    unknown.forEach((id) => this.#logger.warn(`Unknown module "${id}" in config.json`));
    const context = { settings, selectors, build, ...services, activeWorkspace: this.#activeWorkspace };
    this.#started.push(...await this.#starter.startAll(modules, context, report));
    report.useShape(services.shape.run());
    this.#logger.info(
      `${build.vivarcdiVersion} active on Vivaldi ${build.vivaldiVersion}`,
      `(selectors ${selectors.version}, modules: ${this.startedModules.join(", ") || "none"})`
    );
    return "active";
  }
  /**
   * Stops the started modules in reverse order and removes the stylesheets.
   */
  async stop() {
    for (const { id, module } of [...this.#started].reverse()) {
      try {
        await module.stop();
      } catch (error) {
        this.#logger.error(`Module "${id}" failed to stop`, error);
      }
    }
    this.#started = [];
    this.#activeWorkspace.stop();
    this.#workspaces.stop();
    this.#notices?.remove();
    this.#styles.removeAll();
  }
}
export {
  VivArcDi
};
