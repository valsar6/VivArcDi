import { WORKSPACE_NAME_PREF } from "../../shared/spaces/WorkspaceNamePref.js";
import { CommandRunner } from "../commands/CommandRunner.js";
import { SAVE_FAILED_TEXT, WriteWindowPrefCommand } from "../commands/WriteWindowPrefCommand.js";
import { SettingsCard } from "../widgets/SettingsCard.js";
import { SwitchRow } from "../widgets/SwitchRow.js";
const OPTION_LABEL = "Show only the icon of the workspace";
const OPTION_EXPLANATION = "The workspace button shows its icon and hides its name, whatever the tab bar position.";
const PRIVATE_REASON = "This option cannot be changed in a private window.";
const UNAVAILABLE_REASON = "Vivaldi does not offer this preference in this version, so it cannot be changed here.";
class WorkspaceIconOption {
  id = "tab-bar";
  title = "Tab bar";
  description = "Choose how the workspace button looks.";
  tab = "look";
  #prefs;
  /** @param prefs The window preferences, over the bridge. */
  constructor(prefs) {
    this.#prefs = prefs;
  }
  /**
   * @param host Element that receives the option.
   * @param services What the section may use.
   */
  render(host, services) {
    void this.#draw(host, services).catch((error) => services.logger.error("the workspace icon option cannot be drawn", error));
  }
  async #draw(host, services) {
    const value = await this.#read(services);
    const known = typeof value === "boolean";
    const reason = services.priv ? PRIVATE_REASON : known ? "" : UNAVAILABLE_REASON;
    const staging = host.ownerDocument.createElement("div");
    const toggle = SwitchRow.render(staging, {
      label: OPTION_LABEL,
      explanation: OPTION_EXPLANATION,
      checked: value === false,
      disabled: reason !== "",
      ...reason === "" ? {} : { reason },
      onChange: (checked) => void this.#write(toggle, checked, services)
    });
    SettingsCard.render(host, [toggle.parentElement]);
  }
  async #read(services) {
    try {
      return await this.#prefs.get(WORKSPACE_NAME_PREF);
    } catch (error) {
      services.logger.warn("the workspace icon preference cannot be read", error);
      return void 0;
    }
  }
  async #write(toggle, checked, services) {
    const command = new WriteWindowPrefCommand(this.#prefs, WORKSPACE_NAME_PREF, !checked);
    const view = { show: (message) => SwitchRow.setNote(toggle, message), restore: () => SwitchRow.setChecked(toggle, !checked) };
    await new CommandRunner(services.logger).run(command, view);
  }
}
export {
  OPTION_EXPLANATION,
  OPTION_LABEL,
  PRIVATE_REASON,
  SAVE_FAILED_TEXT,
  UNAVAILABLE_REASON,
  WorkspaceIconOption
};
