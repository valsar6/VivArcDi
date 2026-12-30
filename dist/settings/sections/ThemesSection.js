import { ThemePalettes } from "../../modules/sidebarlook/ThemePalettes.js";
import { Palettes } from "../../shared/look/Palettes.js";
import { ApplyThemeCommand, CURRENT_THEME_KEY, THEME_COMMAND } from "../commands/ApplyThemeCommand.js";
import { CommandRunner } from "../commands/CommandRunner.js";
import { CurrentLayout } from "../look/CurrentLayout.js";
import { PageColors } from "../look/PageColors.js";
import { CardGroup } from "../widgets/CardGroup.js";
import { SettingsCard } from "../widgets/SettingsCard.js";
import { SwitchRow } from "../widgets/SwitchRow.js";
import { WindowDrawing } from "../widgets/WindowDrawing.js";
const SKIN_LABEL = "Colors from the Vivaldi theme";
const SKIN_EXPLANATION = "The tab bar and the sidebar take the colors of the active Vivaldi theme, also when it changes. Off, they take the colors of your VivArcDi theme.";
const SKIN_PRIVATE_REASON = "This option cannot be changed in a private window.";
const SKIN_SAVE_FAILED = "The choice could not be saved.";
const THEMES = [
  { id: "vivarcdi-light", name: "Light" },
  { id: "vivarcdi-pink", name: "Pink" },
  { id: "vivarcdi-green", name: "Green" },
  { id: "vivarcdi-dark", name: "Dark" },
  { id: "vivarcdi-pure-dark", name: "Pure Dark" }
];
class ThemesSection {
  id = "themes";
  title = "Theme";
  description = "The VivArcDi themes for Vivaldi. The installer adds them with theme apply.";
  tab = "look";
  #layout;
  /** @param layout The tab bar layout the drawings show. */
  constructor(layout = new CurrentLayout()) {
    this.#layout = layout;
  }
  /**
   * Draws the switch "Colors from the Vivaldi theme" above the cards and the five themes as cards,
   * marks the current one and, when Vivaldi accepts the write, selects a theme on click; otherwise
   * it names the command that does.
   *
   * @param host Empty element below the title and description.
   * @param services What the section may use.
   */
  render(host, services) {
    this.#drawSkin(host, services);
    const group = new CardGroup();
    const note = host.ownerDocument.createElement("p");
    const grid = host.ownerDocument.createElement("div");
    const cards = THEMES.map(({ id, name }) => ({ id, name, preview: (preview) => this.#picture(preview, id) }));
    group.render(grid, cards, "", (id) => this.#choose(id, group, note, services));
    host.append(grid, note);
    void this.#markCurrent(group, services);
  }
  #picture(preview, id) {
    const colors = Palettes.byName(ThemePalettes.paletteFor(id));
    const page = PageColors.isLight(colors.ink) ? "dark" : "light";
    this.#layout.watch((rows) => WindowDrawing.draw(preview, { colors, rows, page }));
  }
  #drawSkin(host, services) {
    const staging = host.ownerDocument.createElement("div");
    const toggle = SwitchRow.render(staging, {
      label: SKIN_LABEL,
      explanation: SKIN_EXPLANATION,
      checked: services.skin.get() === Palettes.vivaldiName,
      disabled: services.priv,
      ...services.priv ? { reason: SKIN_PRIVATE_REASON } : {},
      onChange: (checked) => void this.#chooseSkin(toggle, checked, services)
    });
    SettingsCard.render(host, [toggle.parentElement]);
  }
  async #chooseSkin(toggle, checked, services) {
    const outcome = await services.skin.set(checked ? Palettes.vivaldiName : "palette");
    if (outcome === "failed") {
      SwitchRow.setChecked(toggle, !checked);
      SwitchRow.setNote(toggle, SKIN_SAVE_FAILED);
    }
  }
  async #markCurrent(group, services) {
    if (!services.prefs.available) {
      return;
    }
    try {
      const current = await services.prefs.get(CURRENT_THEME_KEY);
      group.mark(typeof current === "string" ? current : "");
    } catch (error) {
      services.logger.warn("Cannot read the current theme", error);
    }
  }
  #choose(id, group, note, services) {
    const command = new ApplyThemeCommand(services.prefs, services.priv, id, services.logger);
    const view = { show: (message) => void (note.textContent = message), restore: () => void 0 };
    void new CommandRunner(services.logger).run(command, view).then((outcome) => {
      if (outcome.kind === "done") {
        group.mark(id);
      }
    });
  }
}
export {
  CURRENT_THEME_KEY,
  SKIN_EXPLANATION,
  SKIN_LABEL,
  SKIN_PRIVATE_REASON,
  SKIN_SAVE_FAILED,
  THEMES,
  THEME_COMMAND,
  ThemesSection
};
