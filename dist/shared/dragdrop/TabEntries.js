const TAB_ENTRIES_TYPE = "vivaldi/x-tab-entries";
class TabEntries {
  /**
   * @param transfer The data of an HTML5 drag, if the event has any.
   * @returns Whether the drag carries tabs of Vivaldi, that is `vivaldi/x-tab-entries`.
   */
  static carriedBy(transfer) {
    return Array.from(transfer?.types ?? []).includes(TAB_ENTRIES_TYPE);
  }
  /**
   * @param transfer The data of an HTML5 drop; a `dragover` does not let it be read.
   * @param tabId The tab to look for.
   * @returns Whether that tab is one of the dragged tabs.
   */
  static includes(transfer, tabId) {
    try {
      const { ids } = JSON.parse(transfer?.getData(TAB_ENTRIES_TYPE) ?? "");
      return Array.isArray(ids) && ids.some((id) => Number(id) === tabId);
    } catch {
      return false;
    }
  }
}
export {
  TAB_ENTRIES_TYPE,
  TabEntries
};
