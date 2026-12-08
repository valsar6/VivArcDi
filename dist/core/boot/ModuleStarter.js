import { BrowserExtensions } from "../browser/BrowserExtensions.js";
import { BrowserPageTools } from "../browser/BrowserPageTools.js";
import { BrowserSiteSettings } from "../browser/BrowserSiteSettings.js";
import { BrowserSearch } from "../browser/BrowserSearch.js";
import { BrowserWindows } from "../browser/BrowserWindows.js";
class ModuleStarter {
  #services;
  #logger;
  /**
   * Builds a starter from the services of a window, filling in the APIs that were not given.
   *
   * @param services The services shared by the modules; windows, search, extensions, page tools and site
   * settings may be missing.
   * @param logger The application logger.
   * @returns The starter.
   */
  static of(services, logger) {
    return new ModuleStarter(
      {
        ...services,
        windows: services.windows ?? new BrowserWindows(void 0),
        search: services.search ?? new BrowserSearch(void 0),
        extensions: services.extensions ?? new BrowserExtensions(void 0, void 0),
        pageTools: services.pageTools ?? new BrowserPageTools(void 0, void 0),
        siteSettings: services.siteSettings ?? new BrowserSiteSettings(void 0, void 0, logger)
      },
      logger
    );
  }
  /**
   * Starts one module with a context built from the injected services.
   *
   * @param services The services every module receives.
   * @param logger Logger of the application; each module gets a child.
   */
  constructor(services, logger) {
    this.#services = services;
    this.#logger = logger;
  }
  /**
   * Starts the modules in order, records how each ended and keeps going after a failure.
   *
   * @param entries The modules to start.
   * @param start The services of this window and the checked settings.
   * @param report Receives the outcome of each module.
   * @returns The modules that started.
   */
  async startAll(entries, start, report) {
    const started = [];
    for (const entry of entries) {
      const outcome = await this.start(entry, start);
      report.record(entry.id, outcome);
      if (outcome === "started") {
        started.push(entry);
      }
    }
    return started;
  }
  /**
   * Starts a module. A failure is logged, never thrown.
   *
   * @param entry The module to start.
   * @param start The services of this window and the checked settings.
   * @returns How the module ended: started, failed, or off by invalid options.
   */
  async start(entry, start) {
    const { settings, selectors, build, storage, syncAreaStorage, notices, activeWorkspace, shape } = start;
    const options = settings.optionsOf(entry.id);
    const logger = this.#logger.child(entry.id);
    if (options === null) {
      logger.warn("stays off: invalid options");
      return "invalid-options";
    }
    try {
      await entry.module.start({
        ...this.#services,
        selectors,
        logger,
        options,
        build,
        modules: settings.all,
        storage,
        syncAreaStorage,
        notices,
        activeWorkspace,
        shape
      });
      return "started";
    } catch (error) {
      logger.error("Failed to start", error);
      return "failed";
    }
  }
}
export {
  ModuleStarter
};
