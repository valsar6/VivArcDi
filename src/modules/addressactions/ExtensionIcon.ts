import type { InstalledExtension, ToolbarExtension } from '../../core/browser/BrowserExtensions.js';

const NORMAL = 1;
const DOUBLE = 2;
const CLOSEST_BIGGER = 1;
const CLOSEST_SMALLER = 2;
const ACTION_ICON = /^data:image\/png;base64,[\w+/=]+$/;

/** What the icon of an extension is chosen from: the icons it declares and the one on its action. */
export type ExtensionIconSource = Pick<InstalledExtension, 'id'> &
  Partial<Pick<InstalledExtension, 'icons'>> &
  Partial<Pick<ToolbarExtension, 'badgeIcon'>>;

export class ExtensionIcon {
  /**
   * The address of an icon that exists: the smallest declared icon that covers the size, else the biggest
   * declared one, else the icon of the action. Chromium answers with its puzzle piece for a match that has
   * no icon, so the match type follows the declared sizes.
   *
   * @param extension The extension.
   * @param size The icon size in pixels.
   * @returns The URL of the image.
   */
  public static url({ id, icons = [], badgeIcon = '' }: ExtensionIconSource, size: number): string {
    if (icons.length === 0 && ACTION_ICON.test(badgeIcon)) {
      return badgeIcon;
    }
    const match = icons.some((icon) => icon.size >= size) ? CLOSEST_BIGGER : CLOSEST_SMALLER;
    return `chrome://extension-icon/${id}/${size}/${match}`;
  }

  /**
   * @param extension The extension.
   * @param size The width of the image in CSS pixels.
   * @returns The `srcset` of the image, for normal and for high density screens.
   */
  public static srcset(extension: ExtensionIconSource, size: number): string {
    return [NORMAL, DOUBLE].map((density) => `${ExtensionIcon.url(extension, size * density)} ${density}x`).join(', ');
  }
}
