import type { ToolbarExtension } from '../../core/browser/BrowserExtensions.js';

export class ExtensionChoice {
  /**
   * Picks the extension for the shortcut: the wanted one when it is usable, otherwise the first
   * usable one. Usable means visible, enabled and not reported as unpinned from the toolbar; an
   * extension whose pinning is not reported counts as pinned.
   *
   * @param list The extensions of Vivaldi's toolbar, in its order.
   * @param wantedId The id the user asked for, or an empty string.
   * @returns The chosen extension, or null when none can be shown.
   */
  public static pick(list: readonly ToolbarExtension[], wantedId: string): ToolbarExtension | null {
    const usable = list.filter(
      (extension) => extension.visible && extension.enabled && extension.isOnToolbar !== false,
    );
    return usable.find((extension) => extension.id === wantedId) ?? usable[0] ?? null;
  }
}
