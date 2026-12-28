const CURRENT_THEME_KEY = "vivaldi.themes.current";
const THEME_SCHEDULE_KEY = "vivaldi.theme.schedule.enabled";
const THEME_SCHEDULE_OFF = "off";
const THEME_COMMAND = "python3 installer theme apply --theme";
class ApplyThemeCommand {
  id = "apply-theme";
  #prefs;
  #priv;
  #theme;
  #logger;
  /**
   * @param prefs Vivaldi's preferences.
   * @param priv True in a private window.
   * @param theme The theme id.
   * @param logger Receives the warning when the write throws.
   */
  constructor(prefs, priv, theme, logger) {
    this.#prefs = prefs;
    this.#priv = priv;
    this.#theme = theme;
    this.#logger = logger.child("ApplyThemeCommand");
  }
  unavailableReason() {
    return this.#priv || !this.#prefs.canSet ? this.#installerText() : null;
  }
  async execute() {
    try {
      this.#prefs.set(THEME_SCHEDULE_KEY, THEME_SCHEDULE_OFF);
      this.#prefs.set(CURRENT_THEME_KEY, this.#theme);
      return await Promise.resolve({ kind: "done" });
    } catch (error) {
      this.#logger.warn("Cannot select the theme", error);
      return { kind: "failed", message: this.#installerText() };
    }
  }
  async undo() {
    await Promise.resolve();
  }
  #installerText() {
    return `To select this theme, run: ${THEME_COMMAND} ${this.#theme}`;
  }
}
export {
  ApplyThemeCommand,
  CURRENT_THEME_KEY,
  THEME_COMMAND,
  THEME_SCHEDULE_KEY,
  THEME_SCHEDULE_OFF
};
