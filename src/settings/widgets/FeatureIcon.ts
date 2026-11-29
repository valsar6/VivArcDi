import { GROUP_STYLES } from '../FeatureGroups.js';
import type { GroupId } from '../FeatureGroups.js';

export const FEATURE_ICON_ATTRIBUTE = 'data-vivarcdi-feature-icon';
export const GROUP_ATTRIBUTE = 'data-vivarcdi-group';

export class FeatureIcon {
  /**
   * Draws a rounded square with the glyph of a group; the stylesheet colors it by the group attribute.
   *
   * @param host Element that receives the icon.
   * @param group The group of the module.
   * @returns The icon.
   */
  public static render(host: HTMLElement, group: GroupId): HTMLElement {
    const icon = host.ownerDocument.createElement('span');
    icon.setAttribute(FEATURE_ICON_ATTRIBUTE, '');
    icon.setAttribute(GROUP_ATTRIBUTE, group);
    icon.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${GROUP_STYLES[group].glyph}"/></svg>`;
    host.append(icon);
    return icon;
  }
}
