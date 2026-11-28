import type { ToolbarExtension } from '../../core/browser/BrowserExtensions.js';

export class ExtensionChoice {
  /**
   * Picks the extension for the shortcut: the wanted one when it is visible and enabled, otherwise
   * the first visible and enabled one.
   *
   * @param list The extensions of Vivaldi's toolbar, in its order.
   * @param wantedId The id the user asked for, or an empty string.
   * @returns The chosen extension, or null when none can be shown.
   */
  public static pick(list: readonly ToolbarExtension[], wantedId: string): ToolbarExtension | null {
    const usable = list.filter((extension) => extension.visible && extension.enabled);
    return usable.find((extension) => extension.id === wantedId) ?? usable[0] ?? null;
  }
}
