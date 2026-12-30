import { CONFIRM_BUTTON, CONFIRM_TEXT, confirmTextOf } from "../../modules/settingspage/bridge/WavesProtocol.js";
import { ChooseWaveCommand } from "../commands/ChooseWaveCommand.js";
import { CommandRunner } from "../commands/CommandRunner.js";
import { CardGroup } from "../widgets/CardGroup.js";
import { WindowDrawing } from "../widgets/WindowDrawing.js";
const STATUS_ATTRIBUTE = "data-vivarcdi-status";
const CONFIRM_ATTRIBUTE = "data-vivarcdi-confirm";
class WavesSection {
  id = "tab-bar-waves";
  title = "Tab bar";
  description = "Choose how the toolbar buttons are arranged around the tabs.";
  tab = "look";
  #waves;
  #group = new CardGroup();
  #above;
  /**
   * @param waves The waves, over the bridge.
   * @param above An option drawn above the cards, independent of them.
   */
  constructor(waves, above = null) {
    this.#waves = waves;
    this.#above = above;
  }
  /**
   * @param host Empty element below the title and description.
   * @param services What the section may use.
   */
  render(host, services) {
    const document = host.ownerDocument;
    const above = document.createElement("div");
    this.#above?.render(above, services);
    const cards = document.createElement("div");
    const status = document.createElement("p");
    status.setAttribute(STATUS_ATTRIBUTE, "");
    host.append(above, cards, status);
    void this.#draw(cards, status, services).catch((error) => services.logger.error("the waves cannot be drawn", error));
  }
  async #draw(cards, status, services) {
    const [waves, current] = await Promise.all([this.#waves.waves(), this.#waves.current()]);
    const choose = (wave) => void this.#choose(cards, status, wave, services);
    const pick = (id) => waves.filter((wave) => wave.id === id).forEach(choose);
    this.#group.render(cards, waves.map((wave) => this.#card(wave)), current ?? "", pick);
    this.#waves.onChange((changed) => this.#group.mark(changed ?? ""));
  }
  #card(wave) {
    return { id: wave.id, name: wave.name, preview: (host) => WindowDrawing.draw(host, { rows: wave.preview }) };
  }
  async #choose(cards, status, wave, services) {
    const { id } = wave;
    status.textContent = "";
    if (id !== await this.#waves.current() && await this.#waves.needsConfirmation(id)) {
      this.#confirm(cards, status, wave, services);
      return;
    }
    await this.#apply(status, id, false, services);
  }
  #confirm(cards, status, wave, services) {
    const document = cards.ownerDocument;
    const button = document.createElement("button");
    button.setAttribute("type", "button");
    button.setAttribute(CONFIRM_ATTRIBUTE, wave.id);
    button.textContent = CONFIRM_BUTTON;
    button.addEventListener("click", () => void this.#apply(status, wave.id, true, services));
    status.textContent = confirmTextOf(wave);
    status.append(button);
  }
  async #apply(status, id, confirmed, services) {
    const view = { show: (message) => void (status.textContent = message), restore: () => void 0 };
    await new CommandRunner(services.logger).run(new ChooseWaveCommand(this.#waves, id, confirmed), view);
  }
}
export {
  CONFIRM_ATTRIBUTE,
  CONFIRM_TEXT,
  STATUS_ATTRIBUTE,
  WavesSection
};
