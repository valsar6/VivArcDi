import { CARD_ATTRIBUTE } from "./widgets/CardGroup.js";
import { ROW_ATTRIBUTE } from "./widgets/SwitchRow.js";
const SEARCHING_ATTRIBUTE = "data-vivarcdi-searching";
const FILTERED_ATTRIBUTE = "data-vivarcdi-filtered";
const RESULTS_ATTRIBUTE = "data-vivarcdi-results";
const LABEL = "Find a setting";
const MAGNIFIER = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M7 12a5 5 0 1 1 0-10 5 5 0 0 1 0 10zM10.7 10.7 14 14"/></svg>';
const watchDrawing = (elements, onChange) => {
  const observer = new MutationObserver(onChange);
  elements.forEach((element) => observer.observe(element, { childList: true, subtree: true }));
};
const plain = (text) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
class SettingsSearch {
  #main;
  #panels;
  #field;
  #status;
  #clear;
  /**
   * A field that shows the matching options of every tab, each still usable in place.
   *
   * @param places The host of the field, the content element and its panels.
   * @param watch Tells when a section draws itself again, to filter it again.
   */
  constructor({ host, main, panels }, watch = watchDrawing) {
    this.#main = main;
    this.#panels = panels;
    const document = host.ownerDocument;
    this.#field = document.createElement("input");
    this.#field.setAttribute("type", "search");
    this.#field.setAttribute("placeholder", LABEL);
    this.#field.setAttribute("aria-label", LABEL);
    this.#field.addEventListener("input", () => this.#filter());
    this.#field.addEventListener("keydown", (event) => event.key === "Escape" && this.clear());
    const icon = document.createElement("span");
    icon.innerHTML = MAGNIFIER;
    host.replaceChildren(icon, this.#field);
    this.#status = document.createElement("p");
    this.#status.setAttribute("role", "status");
    this.#clear = document.createElement("button");
    this.#clear.setAttribute("type", "button");
    this.#clear.setAttribute("hidden", "");
    this.#clear.textContent = "Clear search";
    this.#clear.addEventListener("click", () => {
      this.clear();
      this.#field.focus();
    });
    const results = document.createElement("div");
    results.setAttribute(RESULTS_ATTRIBUTE, "");
    results.append(this.#status, this.#clear);
    main.replaceChildren(results, ...panels);
    watch(panels, () => this.#words().length > 0 && this.#filter());
  }
  /** Empties the field and goes back to the open tab. */
  clear() {
    this.#field.value = "";
    this.#filter();
  }
  #words() {
    return plain(this.#field.value).split(/\s+/).filter((word) => word !== "");
  }
  #filter() {
    const words = this.#words();
    const searching = words.length > 0;
    const sections = this.#panels.flatMap((panel) => Array.from(panel.children));
    const found = sections.reduce((sum, section) => sum + this.#section(section, words), 0);
    this.#main.toggleAttribute(SEARCHING_ATTRIBUTE, searching);
    this.#clear.toggleAttribute("hidden", !searching || found > 0);
    this.#status.textContent = searching ? this.#summary(found) : "";
  }
  #summary(found) {
    if (found === 0) {
      return `No setting matches "${this.#field.value.trim()}"`;
    }
    return found === 1 ? "1 setting" : `${found} settings`;
  }
  #section(section, words) {
    const title = Array.from(section.children).find(({ tagName }) => tagName === "H2");
    const whole = title !== void 0 && this.#matches(title, words);
    const { shown } = this.#mark(section, whole ? [] : words);
    const count = whole ? Math.max(shown, 1) : shown;
    section.toggleAttribute(FILTERED_ATTRIBUTE, words.length > 0 && count === 0);
    return count;
  }
  #mark(element, words) {
    if (element.hasAttribute(ROW_ATTRIBUTE) || element.hasAttribute(CARD_ATTRIBUTE)) {
      const matches = this.#matches(element, words);
      element.toggleAttribute(FILTERED_ATTRIBUTE, !matches);
      return { options: 1, shown: Number(matches) };
    }
    const inside = Array.from(element.children).map((child) => this.#mark(child, words));
    const found = { options: inside.reduce((sum, { options }) => sum + options, 0), shown: inside.reduce((sum, { shown }) => sum + shown, 0) };
    element.toggleAttribute(FILTERED_ATTRIBUTE, found.options > 0 && found.shown === 0);
    return found;
  }
  #matches(element, words) {
    const text = plain(this.#textOf(element));
    return words.every((word) => text.includes(word));
  }
  #textOf(element) {
    const children = Array.from(element.children);
    return children.length === 0 ? element.textContent ?? "" : children.map((child) => this.#textOf(child)).join(" ");
  }
}
export {
  FILTERED_ATTRIBUTE,
  RESULTS_ATTRIBUTE,
  SEARCHING_ATTRIBUTE,
  SettingsSearch
};
