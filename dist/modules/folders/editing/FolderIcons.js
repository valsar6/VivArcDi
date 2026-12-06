import { LabelKeys } from "../../../core/browser/LinkLabels.js";
const ICON_TITLE = "Icon";
const FOLDER_ATTRIBUTE = "data-vivarcdi-folder-id";
class FolderIcons {
  #deps;
  /**
   * The command `Change Icon…` of a folder: opens the picker beside the row with the symbols only,
   * and stores the symbol the user chooses as the icon of the folder's label. Reset, shown only
   * while the folder has an icon, removes the icon and leaves the rest of the label. Closing the
   * picker changes nothing.
   *
   * @param dependencies Everything it collaborates with.
   */
  constructor(dependencies) {
    this.#deps = dependencies;
  }
  /**
   * @param folderId The bookmark id of the folder.
   */
  async change(folderId) {
    const anchor = [...this.#deps.section().children].find((row) => row.getAttribute(FOLDER_ATTRIBUTE) === folderId);
    if (anchor === void 0) {
      return;
    }
    const key = LabelKeys.bookmark(folderId);
    const result = await this.#deps.picker.pick({
      anchor,
      tabs: ["icons"],
      title: ICON_TITLE,
      resettable: this.#deps.labels.get(key)?.icon !== void 0
    });
    if (result !== null && "reset" in result) {
      await this.#deps.labels.set(key, { icon: null });
    } else if (result !== null && "icon" in result) {
      await this.#deps.labels.set(key, { icon: result.icon });
    }
  }
}
export {
  FolderIcons,
  ICON_TITLE
};
