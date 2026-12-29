import type { ImportResult, ImportStep } from './ArcImport.js';
import type { PreviewRow } from './ArcPlan.js';

export class ImportReport {
  /**
   * @param amount A number of things.
   * @param noun Their name in the singular.
   * @returns The amount with the noun in the right number.
   */
  public static count(amount: number, noun: string): string {
    return `${amount} ${noun}${amount === 1 ? '' : 's'}`;
  }

  /**
   * @param row A space of the preview.
   * @returns What it holds.
   */
  public static space({ folders, links, openTabs }: PreviewRow): string {
    return `${ImportReport.count(folders, 'folder')}, ${ImportReport.count(links, 'link')}, ${ImportReport.count(openTabs, 'open tab')}`;
  }

  /**
   * @param step What the import is doing.
   * @returns A line that says it.
   */
  public static step(step: ImportStep): string {
    switch (step.kind) {
      case 'favorites':
        return 'Importing the Favorites…';
      case 'space':
        return `Importing ${step.name}…`;
      case 'workspaces':
        return 'Vivaldi is creating the missing workspaces and moves to each new one. Come back to this tab for the result. If nothing happens, click an empty part of the tab bar.';
    }
  }

  /**
   * @param result What the import did.
   * @returns The lines that tell it, the counts first and nothing about what did not occur.
   */
  public static lines(result: ImportResult): readonly string[] {
    const count = (amount: number, noun: string): string => ImportReport.count(amount, noun);
    const when = (amount: number, line: string): readonly string[] => (amount > 0 ? [line] : []);
    return [
      `Added ${count(result.links, 'link')}, ${count(result.folders, 'folder')} and ${count(result.workspaces, 'workspace')}.`,
      ...when(result.alreadyThere, `Skipped ${count(result.alreadyThere, 'link')} already there.`),
      ...when(result.notWebPages, `Left out ${count(result.notWebPages, 'link')} whose address is not a web page.`),
      ...when(result.favoritesBeyondGrid, `The grid has no room for ${count(result.favoritesBeyondGrid, 'favorite')}: find them in the Favorites bookmark folder.`),
      ...when(result.foldersTooDeep, `The sidebar does not show ${count(result.foldersTooDeep, 'folder')} nested too deep: find them in the bookmarks.`),
      ...when(result.missingWorkspaces.length, `Not created yet: ${result.missingWorkspaces.join(', ')}. Create a workspace with the same name and its folders appear in it.`),
      ...when(result.colored, `Gave the color of the Arc space to ${count(result.colored, 'workspace')}.`),
      ...when(result.colorsLeftOut, `Left out the color of ${count(result.colorsLeftOut, 'workspace')}. With the workspace sync on and the workspaces created, import the same file again.`),
      ...(result.complete ? [] : ['The import stopped before the end. Import the same file again to add the rest.']),
    ];
  }

  /**
   * @param removed How many bookmarks and folders were taken back.
   * @returns A line that says it.
   */
  public static undone(removed: number): string {
    return `Removed ${ImportReport.count(removed, 'imported item')}. What you changed since and the workspaces with their colors stay.`;
  }
}
