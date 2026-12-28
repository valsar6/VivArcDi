import type { InstalledExtension, ToolbarExtension } from '../../core/browser/BrowserExtensions.js';

const NORMAL = 1;
const DOUBLE = 2;
const CLOSEST_BIGGER = 1;
const CLOSEST_SMALLER = 2;
const ACTION_ICON = /^data:image\/png;base64,[\w+/=]+$/;
const ISLAND_BOX = 24;
const ISLAND_STROKE = 1.5;
const ISLAND_SMALL_STROKE = 2;

const ISLAND_PATHS = [
  'M4.5 17c1.8-2.6 4.4-3.8 7.5-3.8s5.7 1.2 7.5 3.8',
  'M11 13.2c.1-3 .7-5.2 2-7.2',
  'M13 6c-1.7-2-4-2.2-6-.7',
  'M13 6c-2.3-.3-4.2.9-4.8 3.2',
  'M13 6c1.2-2.1 3.4-2.7 5.5-1.6',
  'M13 6c2.3-.1 4 1.3 4.3 3.6',
  'M2 20.5c1.7-1.3 3.3-1.3 5 0s3.3 1.3 5 0 3.3-1.3 5 0 3.3 1.3 5 0',
];

/** What the icon of an extension is chosen from: the icons it declares and the one on its action. */
export type ExtensionIconSource = Pick<InstalledExtension, 'id'> &
  Partial<Pick<InstalledExtension, 'icons'>> &
  Partial<Pick<ToolbarExtension, 'badgeIcon'>>;

export class ExtensionIcon {
  /**
   * @param extension The extension.
   * @returns False when the extension has no icon of its own, so that the island stands in for it.
   */
  public static exists({ icons = [], badgeIcon = '' }: ExtensionIconSource): boolean {
    return icons.length > 0 || ACTION_ICON.test(badgeIcon);
  }

  /**
   * The mark of an extension without an icon: a small island with a palm, in the color of the text around it.
   *
   * @param size The width and height in pixels; a small island has thicker lines.
   * @returns The SVG markup.
   */
  public static island(size: number): string {
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ISLAND_BOX} ${ISLAND_BOX}" width="${size}" height="${size}" ` +
      `fill="none" stroke="currentColor" stroke-width="${size < ISLAND_BOX ? ISLAND_SMALL_STROKE : ISLAND_STROKE}" ` +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      `${ISLAND_PATHS.map((path) => `<path d="${path}"/>`).join('')}</svg>`
    );
  }

  /**
   * The address of the icon of an extension that has one: the smallest declared icon that covers the size, else the biggest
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
