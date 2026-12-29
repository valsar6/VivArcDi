class ImportReport {
  /**
   * @param amount A number of things.
   * @param noun Their name in the singular.
   * @returns The amount with the noun in the right number.
   */
  static count(amount, noun) {
    return `${amount} ${noun}${amount === 1 ? "" : "s"}`;
  }
  /**
   * @param row A space of the preview.
   * @returns What it holds.
   */
  static space({ folders, links, openTabs }) {
    return `${ImportReport.count(folders, "folder")}, ${ImportReport.count(links, "link")}, ${ImportReport.count(openTabs, "open tab")}`;
  }
  /**
   * @param step What the import is doing.
   * @returns A line that says it.
   */
  static step(step) {
    switch (step.kind) {
      case "favorites":
        return "Importing the Favorites\u2026";
      case "space":
        return `Importing ${step.name}\u2026`;
      case "workspaces":
        return "Vivaldi is creating the missing workspaces and moves to each new one. Come back to this tab for the result. If nothing happens, click an empty part of the tab bar.";
    }
  }
  /**
   * @param result What the import did.
   * @returns The lines that tell it, the counts first and nothing about what did not occur.
   */
  static lines(result) {
    const count = (amount, noun) => ImportReport.count(amount, noun);
    const when = (amount, line) => amount > 0 ? [line] : [];
    return [
      `Added ${count(result.links, "link")}, ${count(result.folders, "folder")} and ${count(result.workspaces, "workspace")}.`,
      ...when(result.alreadyThere, `Skipped ${count(result.alreadyThere, "link")} already there.`),
      ...when(result.notWebPages, `Left out ${count(result.notWebPages, "link")} whose address is not a web page.`),
      ...when(result.favoritesBeyondGrid, `The grid has no room for ${count(result.favoritesBeyondGrid, "favorite")}: find them in the Favorites bookmark folder.`),
      ...when(result.foldersTooDeep, `The sidebar does not show ${count(result.foldersTooDeep, "folder")} nested too deep: find them in the bookmarks.`),
      ...when(result.missingWorkspaces.length, `Not created yet: ${result.missingWorkspaces.join(", ")}. Create a workspace with the same name and its folders appear in it.`),
      ...when(result.colored, `Gave the color of the Arc space to ${count(result.colored, "workspace")}.`),
      ...when(result.colorsLeftOut, `Left out the color of ${count(result.colorsLeftOut, "workspace")}. With the workspace sync on and the workspaces created, import the same file again.`),
      ...result.complete ? [] : ["The import stopped before the end. Import the same file again to add the rest."]
    ];
  }
  /**
   * @param removed How many bookmarks and folders were taken back.
   * @returns A line that says it.
   */
  static undone(removed) {
    return `Removed ${ImportReport.count(removed, "imported item")}. What you changed since and the workspaces with their colors stay.`;
  }
}
export {
  ImportReport
};
