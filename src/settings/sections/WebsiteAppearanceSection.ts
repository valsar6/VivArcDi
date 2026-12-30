import type { WindowPrefsApi } from '../../modules/settingspage/bridge/WindowPrefsProtocol.js';
import { WEBSITE_APPEARANCE_PREF, WEBSITE_APPEARANCES } from '../../modules/settingspage/bridge/WebsiteAppearancePref.js';
import type { WebsiteAppearance } from '../../modules/settingspage/bridge/WebsiteAppearancePref.js';
import { CommandRunner } from '../commands/CommandRunner.js';
import { WriteWindowPrefCommand } from '../commands/WriteWindowPrefCommand.js';
import type { SettingsSection } from '../SettingsSection.js';
import type { SettingsServices } from '../SettingsServices.js';
import { CardGroup } from '../widgets/CardGroup.js';

export const PRIVATE_REASON = 'The website appearance cannot be changed in a private window.';
export const UNAVAILABLE_REASON = 'The website appearance is not available here, so it cannot be changed.';

const APPEARANCE_ATTRIBUTE = 'data-vivarcdi-appearance';
const LIGHT_IMAGE = 'icons/vivarcdi.svg';
const DARK_IMAGE = 'icons/vivarcdi-dark.svg';
const IMAGES: Record<WebsiteAppearance['id'], readonly string[]> = {
  light: [LIGHT_IMAGE],
  dark: [DARK_IMAGE],
  auto: [LIGHT_IMAGE, DARK_IMAGE],
};

interface View {
  readonly group: CardGroup;
  readonly grid: HTMLElement;
  readonly note: HTMLElement;
}

/** The Light / Dark / Auto choice for how websites present themselves; themes are not touched. */
export class WebsiteAppearanceSection implements SettingsSection {
  public readonly id = 'website-appearance';
  public readonly title = 'Websites';
  public readonly description = 'Ask websites for their light or dark version. Your theme stays as it is.';
  public readonly tab = 'look';

  readonly #prefs: WindowPrefsApi | null;

  /** @param prefs The window preferences, over the bridge, or null where there is no bridge. */
  constructor(prefs: WindowPrefsApi | null) {
    this.#prefs = prefs;
  }

  /**
   * Draws the three cards, disabled until the preference is read, and reads it again each time the
   * page is shown, so that a change made in Vivaldi's own settings appears.
   *
   * @param host Empty element below the title and description.
   * @param services What the section may use.
   */
  public render(host: HTMLElement, services: SettingsServices): void {
    const document = host.ownerDocument;
    const view = { group: new CardGroup(), grid: document.createElement('div'), note: document.createElement('p') };
    const cards = WEBSITE_APPEARANCES.map(({ id, name }) => ({ id, name, preview: (preview: HTMLElement): void => this.#picture(preview, id) }));
    view.group.render(view.grid, cards, '', (id) => void this.#choose(id, view, services));
    this.#enable(view, false);
    host.append(view.grid, view.note);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'hidden') {
        void this.#show(view, services);
      }
    });
    void this.#show(view, services);
  }

  #picture(preview: HTMLElement, id: WebsiteAppearance['id']): void {
    preview.setAttribute(APPEARANCE_ATTRIBUTE, id);
    for (const source of IMAGES[id]) {
      const picture = preview.ownerDocument.createElement('img');
      picture.setAttribute('src', source);
      picture.setAttribute('alt', '');
      preview.append(picture);
    }
  }

  async #show(view: View, services: SettingsServices): Promise<void> {
    const current = await this.#read(services);
    view.group.mark(current?.id ?? '');
    this.#enable(view, current !== undefined && !services.priv);
    view.note.textContent = services.priv ? PRIVATE_REASON : current === undefined ? UNAVAILABLE_REASON : '';
  }

  async #read(services: SettingsServices): Promise<WebsiteAppearance | undefined> {
    if (this.#prefs === null) {
      return undefined;
    }
    try {
      const value = await this.#prefs.get(WEBSITE_APPEARANCE_PREF);
      return WEBSITE_APPEARANCES.find((appearance) => appearance.value === value);
    } catch (error) {
      services.logger.warn('the website appearance cannot be read', error);
      return undefined;
    }
  }

  #enable(view: View, enabled: boolean): void {
    for (const button of Array.from(view.grid.children)) {
      button.toggleAttribute('disabled', !enabled);
    }
  }

  async #choose(id: string, view: View, services: SettingsServices): Promise<void> {
    const chosen = WEBSITE_APPEARANCES.find((appearance) => appearance.id === id);
    if (this.#prefs === null || chosen === undefined) {
      return;
    }
    view.note.textContent = '';
    const command = new WriteWindowPrefCommand(this.#prefs, WEBSITE_APPEARANCE_PREF, chosen.value);
    const feedback = { show: (message: string): void => void (view.note.textContent = message), restore: (): void => undefined };
    const outcome = await new CommandRunner(services.logger).run(command, feedback);
    if (outcome.kind === 'done') {
      view.group.mark(id);
    }
  }
}
