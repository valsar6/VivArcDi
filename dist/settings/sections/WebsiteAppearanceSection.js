import { WEBSITE_APPEARANCE_PREF, WEBSITE_APPEARANCES } from "../../modules/settingspage/bridge/WebsiteAppearancePref.js";
import { CommandRunner } from "../commands/CommandRunner.js";
import { WriteWindowPrefCommand } from "../commands/WriteWindowPrefCommand.js";
import { CardGroup } from "../widgets/CardGroup.js";
const PRIVATE_REASON = "The website appearance cannot be changed in a private window.";
const UNAVAILABLE_REASON = "The website appearance is not available here, so it cannot be changed.";
const APPEARANCE_ATTRIBUTE = "data-vivarcdi-appearance";
const LIGHT_IMAGE = "icons/vivarcdi.svg";
const DARK_IMAGE = "icons/vivarcdi-dark.svg";
const IMAGES = {
  light: [LIGHT_IMAGE],
  dark: [DARK_IMAGE],
  auto: [LIGHT_IMAGE, DARK_IMAGE]
};
class WebsiteAppearanceSection {
  id = "website-appearance";
  title = "Website appearance";
  description = "Ask websites for their light or dark version. Your theme stays as it is.";
  #prefs;
  /** @param prefs The window preferences, over the bridge, or null where there is no bridge. */
  constructor(prefs) {
    this.#prefs = prefs;
  }
  /**
   * Draws the three cards, disabled until the preference is read, and reads it again each time the
   * page is shown, so that a change made in Vivaldi's own settings appears.
   *
   * @param host Empty element below the title and description.
   * @param services What the section may use.
   */
  render(host, services) {
    const document = host.ownerDocument;
    const view = { group: new CardGroup(), grid: document.createElement("div"), note: document.createElement("p") };
    const cards = WEBSITE_APPEARANCES.map(({ id, name }) => ({ id, name, preview: (preview) => this.#picture(preview, id) }));
    view.group.render(view.grid, cards, "", (id) => void this.#choose(id, view, services));
    this.#enable(view, false);
    host.append(view.grid, view.note);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState !== "hidden") {
        void this.#show(view, services);
      }
    });
    void this.#show(view, services);
  }
  #picture(preview, id) {
    preview.setAttribute(APPEARANCE_ATTRIBUTE, id);
    for (const source of IMAGES[id]) {
      const picture = preview.ownerDocument.createElement("img");
      picture.setAttribute("src", source);
      picture.setAttribute("alt", "");
      preview.append(picture);
    }
  }
  async #show(view, services) {
    const current = await this.#read(services);
    view.group.mark(current?.id ?? "");
    this.#enable(view, current !== void 0 && !services.priv);
    view.note.textContent = services.priv ? PRIVATE_REASON : current === void 0 ? UNAVAILABLE_REASON : "";
  }
  async #read(services) {
    if (this.#prefs === null) {
      return void 0;
    }
    try {
      const value = await this.#prefs.get(WEBSITE_APPEARANCE_PREF);
      return WEBSITE_APPEARANCES.find((appearance) => appearance.value === value);
    } catch (error) {
      services.logger.warn("the website appearance cannot be read", error);
      return void 0;
    }
  }
  #enable(view, enabled) {
    for (const button of Array.from(view.grid.children)) {
      button.toggleAttribute("disabled", !enabled);
    }
  }
  async #choose(id, view, services) {
    const chosen = WEBSITE_APPEARANCES.find((appearance) => appearance.id === id);
    if (this.#prefs === null || chosen === void 0) {
      return;
    }
    view.note.textContent = "";
    const command = new WriteWindowPrefCommand(this.#prefs, WEBSITE_APPEARANCE_PREF, chosen.value);
    const feedback = { show: (message) => void (view.note.textContent = message), restore: () => void 0 };
    const outcome = await new CommandRunner(services.logger).run(command, feedback);
    if (outcome.kind === "done") {
      view.group.mark(id);
    }
  }
}
export {
  PRIVATE_REASON,
  UNAVAILABLE_REASON,
  WebsiteAppearanceSection
};
