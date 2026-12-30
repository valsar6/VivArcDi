import { APP_ICONS, ICON_COMMAND } from "../AppIcons.js";
import { CommandRunner } from "../commands/CommandRunner.js";
import { CopyTextCommand } from "../commands/CopyTextCommand.js";
import { CardGroup } from "../widgets/CardGroup.js";
class IconSection {
  id = "icon";
  title = "App icon";
  description = "The application icon of VivArcDi. This page only shows the command that applies it.";
  tab = "look";
  #copier;
  /** @param copier Puts the command on the clipboard. */
  constructor(copier) {
    this.#copier = copier;
  }
  /**
   * Draws one radio card per application icon, the command for the chosen one and a **Copy**
   * button. The choice lives only in this section: nothing is written and nothing is run.
   *
   * @param host Empty element below the title and description.
   * @param services What the section may use.
   */
  render(host, services) {
    const document = host.ownerDocument;
    const grid = document.createElement("div");
    const command = document.createElement("pre");
    const copy = document.createElement("button");
    copy.setAttribute("type", "button");
    copy.setAttribute("data-vivarcdi-copy", "");
    copy.textContent = "Copy";
    let chosen = APP_ICONS[0]?.id ?? "";
    const group = new CardGroup();
    const show = (id) => {
      chosen = id;
      command.textContent = ICON_COMMAND(id);
      group.mark(id);
    };
    const cards = APP_ICONS.map(({ id, name, image }) => ({
      id,
      name,
      preview: (preview) => {
        const picture = document.createElement("img");
        picture.setAttribute("src", image);
        picture.setAttribute("alt", "");
        preview.append(picture);
      }
    }));
    group.render(grid, cards, chosen, show);
    command.textContent = ICON_COMMAND(chosen);
    copy.addEventListener("click", () => void this.#copy(chosen, copy, services));
    host.append(grid, command, copy);
  }
  async #copy(id, button, services) {
    const view = { show: (message) => void (button.textContent = message), restore: () => void 0 };
    await new CommandRunner(services.logger).run(new CopyTextCommand(this.#copier, ICON_COMMAND(id), services.logger), view);
  }
}
export {
  IconSection
};
