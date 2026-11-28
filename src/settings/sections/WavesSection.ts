import type { WaveInfo, WavesApi } from '../../modules/settingspage/bridge/WavesProtocol.js';
import type { SettingsSection } from '../SettingsSection.js';
import type { SettingsServices } from '../SettingsServices.js';
import { CardGroup } from '../widgets/CardGroup.js';
import { PreviewDrawing } from './PreviewDrawing.js';

export const CONFIRM_TEXT = 'Your toolbar buttons match no wave. Choosing a wave replaces them; VivArcDi keeps a copy.';
export const STATUS_ATTRIBUTE = 'data-vivarcdi-status';
export const CONFIRM_ATTRIBUTE = 'data-vivarcdi-confirm';

/** The Tab bar section's wave layouts, as cards. */
export class WavesSection implements SettingsSection {
  public readonly id = 'tab-bar-waves';
  public readonly title = 'Tab bar';
  public readonly description = 'Choose how the toolbar buttons are arranged around the tabs.';

  readonly #waves: WavesApi;
  readonly #group = new CardGroup();
  readonly #drawing = new PreviewDrawing();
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
    this.#above?.render(host, services);
    const cards = document.createElement('div');
    const status = document.createElement('p');
    status.setAttribute(STATUS_ATTRIBUTE, '');
    host.append(cards, status);
    void this.#draw(cards, status).catch((error: unknown) => services.logger.error('the waves cannot be drawn', error));
  }

  async #draw(cards: HTMLElement, status: HTMLElement): Promise<void> {
    const [waves, current] = await Promise.all([this.#waves.waves(), this.#waves.current()]);
    const choose = (id: string): void => void this.#choose(cards, status, id);
    this.#group.render(cards, waves.map((wave) => this.#card(wave)), current ?? '', choose);
    this.#waves.onChange((changed) => this.#group.mark(changed ?? ''));
  }

  #card(wave: WaveInfo): { id: string; name: string; preview: (host: HTMLElement) => void } {
    return { id: wave.id, name: wave.name, preview: (host) => this.#drawing.draw(host, wave.preview) };
  }

  async #choose(cards: HTMLElement, status: HTMLElement, id: string): Promise<void> {
    status.textContent = '';
    if (await this.#waves.needsConfirmation()) {
      this.#confirm(cards, status, id);
      return;
    }
    await this.#apply(status, id, false);
  }

  #confirm(cards: HTMLElement, status: HTMLElement, id: string): void {
    const document = cards.ownerDocument;
    const button = document.createElement('button');
    button.setAttribute('type', 'button');
    button.setAttribute(CONFIRM_ATTRIBUTE, id);
    button.textContent = 'Replace my buttons';
    button.addEventListener('click', () => void this.#apply(status, id, true));
    status.textContent = CONFIRM_TEXT;
    status.append(button);
  }

  async #apply(status: HTMLElement, id: string, confirmed: boolean): Promise<void> {
    try {
      await this.#waves.choose(id, { confirmed });
      status.textContent = '';
    } catch (error) {
      status.textContent = error instanceof Error ? error.message : String(error);
    }
  }
}
