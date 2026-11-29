import { SettingsChoices } from "./SettingsChoices.js";
class SettingsOverrides {
  /**
   * Lays the module switches the user made in the settings page over `config.json`.
   *
   * @param storage The window's storage; a choice that breaks its schema reads as none.
   * @param privateWindow True in a private window, where the page's choices do not apply.
   * @param modules The `modules` section of `config.json`.
   * @returns A copy where each module named in `config.json` takes its saved switch as `enabled`;
   * every other option and every module without a switch stays as written.
   */
  async apply(storage, privateWindow, modules) {
    const result = { ...modules };
    if (privateWindow) {
      return result;
    }
    const { modules: switches } = await new SettingsChoices(storage, false).read();
    for (const [id, enabled] of Object.entries(switches)) {
      const options = result[id];
      if (options !== void 0) {
        result[id] = { ...options, enabled };
      }
    }
    return result;
  }
}
export {
  SettingsOverrides
};
