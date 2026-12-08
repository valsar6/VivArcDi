import { LabelIcon } from "../../../shared/icons/LabelIcon.js";
import { LinkIcon } from "../../../shared/links/LinkIcon.js";
const LINK_MINUS_ATTRIBUTE = "data-vivarcdi-link-minus";
const FOLDER_MINUS_ATTRIBUTE = "data-vivarcdi-folder-minus";
const LIVE_FOLDER_ATTRIBUTE = "data-vivarcdi-live-folder";
const LIVE_WARNING_ATTRIBUTE = "data-vivarcdi-live-warning";
const LIVE_LABEL_ATTRIBUTE = "data-vivarcdi-live-label";
const ICON_CLASS = "vivarcdi-folders-icon";
const FOLDER_GLYPH_CLASS = "vivarcdi-folders-folder-glyph";
const LINK_LABEL = "Close tab";
const FOLDER_LABEL = "Close tabs";
const LIVE_LABEL = "LIVE";
const LIVE_NAME_SUFFIX = ", live folder";
const SUBTITLE_ATTRIBUTE = "data-vivarcdi-link-subtitle";
const OPEN_TAB_INDENT = 1;
class FolderRowElement {
  #document;
  #editor;
  /**
   * Builds the element of a row with plain DOM calls. A folder row has its icon (the pull-request
   * icon for a live folder), its name or the field that edits it, the LIVE label of a live folder,
   * the warning mark of a live folder whose refresh failed, and a close minus when it owns open link rows. A link row has
   * its icon, its title with the subtitle under it when it has one, and the close minus when its
   * tab is open.
   *
   * @param document The browser window document.
   * @param editor The field that replaces the name of the folder being edited.
   */
  constructor(document, editor) {
    this.#document = document;
    this.#editor = editor;
  }
  /**
   * @param row What to draw.
   * @param hasOpenLinks Whether open link rows follow this folder.
   * @returns The element of the row.
   */
  create(row, hasOpenLinks = false) {
    const element = this.#document.createElement("div");
    element.setAttribute("role", row.kind === "folder" ? "treeitem" : "link");
    element.setAttribute("title", row.kind === "link" && row.subtitle !== void 0 ? `${row.title}
${row.subtitle}` : row.title);
    const depth = row.kind === "link" && row.tab !== void 0 ? row.depth + OPEN_TAB_INDENT : row.depth;
    element.style.setProperty("--vivarcdi-depth", String(depth));
    element.setAttribute("data-vivarcdi-depth", String(row.depth));
    if (row.kind === "folder") {
      this.#fillFolder(element, row, hasOpenLinks);
    } else {
      this.#fillLink(element, row);
    }
    return element;
  }
  #fillFolder(element, row, hasOpenLinks) {
    element.setAttribute("data-vivarcdi-folder-id", row.id);
    element.toggleAttribute("data-vivarcdi-open", row.open);
    element.toggleAttribute("data-vivarcdi-folder-unload", hasOpenLinks);
    element.setAttribute("aria-expanded", String(row.open));
    element.toggleAttribute(LIVE_FOLDER_ATTRIBUTE, row.live === true);
    const name = this.#editor.isEditing(row.id) ? this.#editor.field() : this.#title(row.title);
    const live = row.live === true ? [this.#liveLabel()] : [];
    if (row.live === true) {
      element.setAttribute("aria-label", `${row.title}${LIVE_NAME_SUFFIX}`);
    }
    const warning = row.warning === void 0 ? [] : [this.#warningMark(row.warning)];
    const minus = hasOpenLinks ? [this.#minusButton(FOLDER_MINUS_ATTRIBUTE, FOLDER_LABEL)] : [];
    element.append(this.#folderIcon(row), name, ...live, ...warning, ...minus);
  }
  #fillLink(element, row) {
    element.setAttribute("data-vivarcdi-link-id", row.id);
    element.toggleAttribute("data-vivarcdi-link-open", row.tab !== void 0);
    element.toggleAttribute("data-vivarcdi-link-active", row.tab?.active === true);
    element.toggleAttribute("data-vivarcdi-link-unloaded", row.tab?.unloaded === true);
    element.toggleAttribute(SUBTITLE_ATTRIBUTE, row.subtitle !== void 0);
    const title = this.#title(row.title);
    const text = row.subtitle === void 0 ? title : this.#twoLines(title, row.subtitle);
    element.append(this.#linkIcon(row), text, ...row.tab === void 0 ? [] : [this.#minusButton(LINK_MINUS_ATTRIBUTE, LINK_LABEL)]);
  }
  #linkIcon(row) {
    const chosen = row.icon === void 0 ? null : LabelIcon.create(this.#document, row.icon, ICON_CLASS);
    return chosen ?? LinkIcon.create(this.#document, row, ICON_CLASS, row.favicon ?? row.tab?.favIconUrl);
  }
  #title(text) {
    const label = this.#document.createElement("span");
    label.className = "vivarcdi-folders-title";
    label.textContent = text;
    return label;
  }
  #folderIcon({ live, icon }) {
    const frame = this.#document.createElement("span");
    frame.className = live === true ? "vivarcdi-folders-live-icon" : "vivarcdi-folders-folder-icon";
    const glyph = live === true || icon === void 0 || !("symbol" in icon) ? null : LabelIcon.create(this.#document, icon, FOLDER_GLYPH_CLASS);
    if (glyph === null) {
      return frame;
    }
    const holder = this.#document.createElement("span");
    holder.className = "vivarcdi-folders-folder-frame";
    holder.append(frame, glyph);
    return holder;
  }
  #liveLabel() {
    const label = this.#document.createElement("span");
    label.setAttribute(LIVE_LABEL_ATTRIBUTE, "");
    label.setAttribute("aria-hidden", "true");
    label.textContent = LIVE_LABEL;
    return label;
  }
  #warningMark(reason) {
    const mark = this.#document.createElement("span");
    mark.className = "vivarcdi-folders-live-warning";
    mark.setAttribute(LIVE_WARNING_ATTRIBUTE, "");
    mark.setAttribute("title", reason);
    mark.setAttribute("aria-label", reason);
    return mark;
  }
  #twoLines(title, subtitle) {
    const lines = this.#document.createElement("span");
    lines.className = "vivarcdi-folders-lines";
    const second = this.#document.createElement("span");
    second.className = "vivarcdi-folders-subtitle";
    second.textContent = subtitle;
    lines.append(title, second);
    return lines;
  }
  #minusButton(attribute, label) {
    const button = this.#document.createElement("span");
    button.className = "vivarcdi-folders-minus";
    button.setAttribute("role", "button");
    button.setAttribute("aria-label", label);
    button.setAttribute(attribute, "");
    return button;
  }
}
export {
  FOLDER_MINUS_ATTRIBUTE,
  FolderRowElement,
  ICON_CLASS,
  LINK_MINUS_ATTRIBUTE,
  LIVE_FOLDER_ATTRIBUTE,
  LIVE_WARNING_ATTRIBUTE
};
