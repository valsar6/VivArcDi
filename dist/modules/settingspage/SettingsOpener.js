const OPEN_FAILED_TEXT = "VivArcDi Settings cannot be opened";
const SETTINGS_PATH = "vivarcdi/settings/settings.html";
class SettingsOpener {
  #deps;
  /**
   * Opens the VivArcDi Settings page in a new tab.
   *
   * @param dependencies The tabs, the notices, the logger and the origin the page is served from.
   */
  constructor(dependencies) {
    this.#deps = dependencies;
  }
  /**
   * Opens the page. When the tab cannot be created, logs one warning and shows a notice; never rejects.
   *
   * @returns Resolves when the tab is created or the failure is reported.
   */
  async open() {
    const { tabs, notices, logger, origin } = this.#deps;
    try {
      if (!tabs.available) {
        throw new Error("chrome.tabs is missing");
      }
      await tabs.create({ url: `${origin}/${SETTINGS_PATH}` });
    } catch (error) {
      logger.warn("could not open the VivArcDi Settings page", error);
      notices.show(OPEN_FAILED_TEXT, "error");
    }
  }
}
export {
  OPEN_FAILED_TEXT,
  SETTINGS_PATH,
  SettingsOpener
};
