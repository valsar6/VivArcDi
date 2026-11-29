import { GROUP_STYLES } from "../FeatureGroups.js";
const FEATURE_ICON_ATTRIBUTE = "data-vivarcdi-feature-icon";
const GROUP_ATTRIBUTE = "data-vivarcdi-group";
class FeatureIcon {
  /**
   * Draws a rounded square with the glyph of a group; the stylesheet colors it by the group attribute.
   *
   * @param host Element that receives the icon.
   * @param group The group of the module.
   * @returns The icon.
   */
  static render(host, group) {
    const icon = host.ownerDocument.createElement("span");
    icon.setAttribute(FEATURE_ICON_ATTRIBUTE, "");
    icon.setAttribute(GROUP_ATTRIBUTE, group);
    icon.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${GROUP_STYLES[group].glyph}"/></svg>`;
    host.append(icon);
    return icon;
  }
}
export {
  FEATURE_ICON_ATTRIBUTE,
  FeatureIcon,
  GROUP_ATTRIBUTE
};
