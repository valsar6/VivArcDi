const ARC_FILE_NAME = "StorableSidebar.json";
const MAC_FOLDER = "~/Library/Application Support/Arc/";
const WINDOWS_FOLDER = String.raw`%LOCALAPPDATA%\Packages\TheBrowserCompany.Arc_<id>\LocalCache\Local\Arc\ `.trim();
class ArcFilePlace {
  /**
   * @param platform `navigator.platform` of the computer.
   * @returns A sentence that says where Arc kept its sidebar file and how to reach it.
   */
  static text(platform) {
    if (platform.startsWith("Mac")) {
      return `Arc kept its sidebar in ${ARC_FILE_NAME}, in the folder ${MAC_FOLDER}. In the file dialog press Cmd+Shift+G and paste the folder, since Library is hidden.`;
    }
    if (platform.startsWith("Win")) {
      return `Arc kept its sidebar in ${ARC_FILE_NAME}, in the folder ${WINDOWS_FOLDER}, where <id> differs on each computer.`;
    }
    return `Arc never ran on Linux: copy ${ARC_FILE_NAME} from the Mac or PC where you used it. On a Mac it is in ${MAC_FOLDER}, on Windows in ${WINDOWS_FOLDER}.`;
  }
}
export {
  ARC_FILE_NAME,
  ArcFilePlace
};
