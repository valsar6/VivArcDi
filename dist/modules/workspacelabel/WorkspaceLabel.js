import { Module } from "../../core/boot/Module.js";
import { FrameTask } from "../../core/support/FrameTask.js";
import { WORKSPACE_NAME_PREF } from "../../shared/spaces/WorkspaceNamePref.js";
const MARKER = "data-vivarcdi-workspace-name";
class WorkspaceLabel extends Module {
  static id = "workspace-label";
  static privateWindows = "allowed";
  #stops = [];
  /**
   * Hides the name on the workspace button while the preference `vivaldi.workspaces.button.show_name`
   * is `false`, because Vivaldi ignores it for a button in a vertical tab bar. It marks the body and
   * `workspace-label.css` hides the name under that mark. Any other value removes the mark. IF the
   * preferences are not available, THEN one warning is logged and nothing starts.
   *
   * @param context What the module may use.
   */
  async start({ document, prefs, logger }) {
    if (!prefs.available) {
      logger.warn("the workspace label is not enforced: Vivaldi preferences are not available");
      return;
    }
    const apply = async () => {
      if (await prefs.get(WORKSPACE_NAME_PREF) === false) {
        document.body.setAttribute(MARKER, "hidden");
      } else {
        document.body.removeAttribute(MARKER);
      }
    };
    const task = new FrameTask(() => void apply().catch((error) => logger.warn("the workspace label could not be read", error)));
    this.#stops.push(() => {
      task.cancel();
      document.body.removeAttribute(MARKER);
    });
    if (prefs.canFollow) {
      this.#stops.push(prefs.onChange(WORKSPACE_NAME_PREF, () => task.request()));
    }
    await apply();
  }
  /**
   * Stops following the preference and removes the mark.
   */
  stop() {
    this.#stops.splice(0).reverse().forEach((stop) => stop());
  }
}
export {
  WORKSPACE_NAME_PREF,
  WorkspaceLabel
};
