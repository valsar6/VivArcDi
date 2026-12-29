import { COLOR_ENTRY } from "../../modules/workspacesync/ColorSync.js";
class SpaceColorRequests {
  #parts;
  /**
   * Gives workspaces a color through the settings of the workspace sync (030), which the windows of
   * Vivaldi follow. The colors kept by a window are only read: it holds them in memory and would
   * overwrite a change made here.
   *
   * @param parts What it collaborates with.
   */
  constructor(parts) {
    this.#parts = parts;
  }
  /**
   * @param wanted The colors to give. A workspace that has a color keeps it.
   * @returns How many workspaces took a color and how many could not.
   */
  async give(wanted) {
    const { names, chosen } = this.#parts;
    await names.refresh();
    const own = chosen();
    let colored = 0;
    let colorsLeftOut = 0;
    for (const { workspace, color } of wanted) {
      const id = names.idOf(workspace);
      if (id !== null && own[id] !== void 0) {
        continue;
      }
      const given = id === null ? null : await this.#give(workspace, color);
      colored += given === true ? 1 : 0;
      colorsLeftOut += given === null ? 1 : 0;
    }
    return { colored, colorsLeftOut };
  }
  async #give(workspace, color) {
    const { settings } = this.#parts;
    if (settings === null) {
      return null;
    }
    const stored = await settings.get(workspace, COLOR_ENTRY);
    if (stored !== void 0 && stored !== null) {
      return false;
    }
    await settings.set(workspace, COLOR_ENTRY, color);
    return true;
  }
}
export {
  SpaceColorRequests
};
