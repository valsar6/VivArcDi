import type { WaveInfo, WavesApi } from '../../modules/settingspage/bridge/WavesProtocol.js';
import { CONFIRM_BUTTON, CONFIRM_TEXT, confirmTextOf } from '../../modules/settingspage/bridge/WavesProtocol.js';
import type { SettingsSection } from '../SettingsSection.js';
import type { SettingsServices } from '../SettingsServices.js';
import { ChooseWaveCommand } from '../commands/ChooseWaveCommand.js';
import { CommandRunner } from '../commands/CommandRunner.js';
import { CardGroup } from '../widgets/CardGroup.js';
import { WindowDrawing } from '../widgets/WindowDrawing.js';

export { CONFIRM_TEXT };
export const STATUS_ATTRIBUTE = 'data-vivarcdi-status';
export const CONFIRM_ATTRIBUTE = 'data-vivarcdi-confirm';

/** The Tab bar section's wave layouts, as cards. */
export class WavesSection implements SettingsSection {
  public readonly id = 'tab-bar-waves';
  public readonly title = 'Tab bar';
  public readonly description = 'Choose how the toolbar buttons are arranged around the tabs.';
  public readonly tab = 'look';

  readonly #waves: WavesApi;
  readonly #group = new CardGroup();
  readonly #above: SettingsSection | null;

  /**
   * @param waves The waves, over the bridge.
   * @param above An option drawn above the cards, independent of them.
   */
  constructor(waves: WavesApi, above: SettingsSection | null = null) {
    this.#waves = waves;
    this.#above = above;
  }

  /**
   * @param host Empty element below the title and description.
   * @param services What the section may use.
   */
  public render(host: HTMLElement, services: SettingsServices): void {
    const document = host.ownerDocument;
    const above = document.createElement('div');
    this.#above?.render(above, services);
    const cards = document.createElement('div');
    const status = document.createElement('p');
    status.setAttribute(STATUS_ATTRIBUTE, '');
    host.append(above, cards, status);
    void this.#draw(cards, status, services).catch((error: unknown) => services.logger.error('the waves cannot be drawn', error));
  }

  async #draw(cards: HTMLElement, status: HTMLElement, services: SettingsServices): Promise<void> {
    const [waves, current] = await Promise.all([this.#waves.waves(), this.#waves.current()]);
    const choose = (wave: WaveInfo): void => void this.#choose(cards, status, wave, services);
    const pick = (id: string): void => waves.filter((wave) => wave.id === id).forEach(choose);
    this.#group.render(cards, waves.map((wave) => this.#card(wave)), current ?? '', pick);
    this.#waves.onChange((changed) => this.#group.mark(changed ?? ''));
  }

  #card(wave: WaveInfo): { id: string; name: string; preview: (host: HTMLElement) => void } {
    return { id: wave.id, name: wave.name, preview: (host) => WindowDrawing.draw(host, { rows: wave.preview }) };
  }

  async #choose(cards: HTMLElement, status: HTMLElement, wave: WaveInfo, services: SettingsServices): Promise<void> {
    const { id } = wave;
    status.textContent = '';
    if (id !== (await this.#waves.current()) && (await this.#waves.needsConfirmation(id))) {
      this.#confirm(cards, status, wave, services);
      return;
    }
    await this.#apply(status, id, false, services);
  }

  #confirm(cards: HTMLElement, status: HTMLElement, wave: WaveInfo, services: SettingsServices): void {
    const document = cards.ownerDocument;
    const button = document.createElement('button');
    button.setAttribute('type', 'button');
    button.setAttribute(CONFIRM_ATTRIBUTE, wave.id);
    button.textContent = CONFIRM_BUTTON;
    button.addEventListener('click', () => void this.#apply(status, wave.id, true, services));
    status.textContent = confirmTextOf(wave);
    status.append(button);
  }

  async #apply(status: HTMLElement, id: string, confirmed: boolean, services: SettingsServices): Promise<void> {
    const view = { show: (message: string): void => void (status.textContent = message), restore: (): void => undefined };
    await new CommandRunner(services.logger).run(new ChooseWaveCommand(this.#waves, id, confirmed), view);
  }
}
