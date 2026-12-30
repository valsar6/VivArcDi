import { ThemePalettes } from '../../modules/sidebarlook/ThemePalettes.js';
import { Palettes } from '../../shared/look/Palettes.js';
import { ApplyThemeCommand, CURRENT_THEME_KEY, THEME_COMMAND } from '../commands/ApplyThemeCommand.js';
import { CommandRunner } from '../commands/CommandRunner.js';
import { CurrentLayout } from '../look/CurrentLayout.js';
import { PageColors } from '../look/PageColors.js';
import { CardGroup } from '../widgets/CardGroup.js';
import type { Card } from '../widgets/CardGroup.js';
import { SettingsCard } from '../widgets/SettingsCard.js';
import { SwitchRow } from '../widgets/SwitchRow.js';
import { WindowDrawing } from '../widgets/WindowDrawing.js';
import type { SettingsSection } from '../SettingsSection.js';
import type { SettingsServices } from '../SettingsServices.js';

export { CURRENT_THEME_KEY };

export const SKIN_LABEL = 'Colors from the Vivaldi theme';
export const SKIN_EXPLANATION = 'The tab bar and the sidebar take the colors of the active Vivaldi theme, also when it changes. Off, they take the colors of your VivArcDi theme.';
export const SKIN_PRIVATE_REASON = 'This option cannot be changed in a private window.';
export const SKIN_SAVE_FAILED = 'The choice could not be saved.';

/** The VivArcDi themes of spec 051, in the order of `theme list`. */
export const THEMES: ReadonlyArray<{ readonly id: string; readonly name: string }> = [
  { id: 'vivarcdi-light', name: 'Light' },
  { id: 'vivarcdi-pink', name: 'Pink' },
  { id: 'vivarcdi-green', name: 'Green' },
  { id: 'vivarcdi-dark', name: 'Dark' },
  { id: 'vivarcdi-pure-dark', name: 'Pure Dark' },
];

export { THEME_COMMAND };

export class ThemesSection implements SettingsSection {
  public readonly id = 'themes';
  public readonly title = 'Theme';
  public readonly description = 'The VivArcDi themes for Vivaldi. The installer adds them with theme apply.';
  public readonly tab = 'look';

  readonly #layout: CurrentLayout;

  /** @param layout The tab bar layout the drawings show. */
  constructor(layout: CurrentLayout = new CurrentLayout()) {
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
  public render(host: HTMLElement, services: SettingsServices): void {
    this.#drawSkin(host, services);
    const group = new CardGroup();
    const note = host.ownerDocument.createElement('p');
    const grid = host.ownerDocument.createElement('div');
    const cards: Card[] = THEMES.map(({ id, name }) => ({ id, name, preview: (preview): void => this.#picture(preview, id) }));
    group.render(grid, cards, '', (id) => this.#choose(id, group, note, services));
    host.append(grid, note);
    void this.#markCurrent(group, services);
  }

  #picture(preview: HTMLElement, id: string): void {
    const colors = Palettes.byName(ThemePalettes.paletteFor(id));
    const page = PageColors.isLight(colors.ink) ? 'dark' : 'light';
    this.#layout.watch((rows) => WindowDrawing.draw(preview, { colors, rows, page }));
  }

  #drawSkin(host: HTMLElement, services: SettingsServices): void {
    const staging = host.ownerDocument.createElement('div');
    const toggle = SwitchRow.render(staging, {
      label: SKIN_LABEL,
      explanation: SKIN_EXPLANATION,
      checked: services.skin.get() === Palettes.vivaldiName,
      disabled: services.priv,
      ...(services.priv ? { reason: SKIN_PRIVATE_REASON } : {}),
      onChange: (checked: boolean): void => void this.#chooseSkin(toggle, checked, services),
    });
    SettingsCard.render(host, [toggle.parentElement as HTMLElement]);
  }

  async #chooseSkin(toggle: HTMLElement, checked: boolean, services: SettingsServices): Promise<void> {
    const outcome = await services.skin.set(checked ? Palettes.vivaldiName : 'palette');
    if (outcome === 'failed') {
      SwitchRow.setChecked(toggle, !checked);
      SwitchRow.setNote(toggle, SKIN_SAVE_FAILED);
    }
  }

  async #markCurrent(group: CardGroup, services: SettingsServices): Promise<void> {
    if (!services.prefs.available) {
      return;
    }
    try {
      const current = await services.prefs.get(CURRENT_THEME_KEY);
      group.mark(typeof current === 'string' ? current : '');
    } catch (error) {
      services.logger.warn('Cannot read the current theme', error);
    }
  }

  #choose(id: string, group: CardGroup, note: HTMLElement, services: SettingsServices): void {
    const command = new ApplyThemeCommand(services.prefs, services.priv, id, services.logger);
    const view = { show: (message: string): void => void (note.textContent = message), restore: (): void => undefined };
    void new CommandRunner(services.logger).run(command, view).then((outcome) => {
      if (outcome.kind === 'done') {
        group.mark(id);
      }
    });
  }
}
