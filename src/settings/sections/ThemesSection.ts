import { ApplyThemeCommand, CURRENT_THEME_KEY, THEME_COMMAND } from '../commands/ApplyThemeCommand.js';
import { CommandRunner } from '../commands/CommandRunner.js';
import { CardGroup } from '../widgets/CardGroup.js';
import type { Card } from '../widgets/CardGroup.js';
import type { SettingsSection } from '../SettingsSection.js';
import type { SettingsServices } from '../SettingsServices.js';

export { CURRENT_THEME_KEY };

/** The VivArcDi themes of spec 051, in the order of `theme list`. */
export const THEMES: ReadonlyArray<{ readonly id: string; readonly name: string }> = [
  { id: 'vivarcdi-light', name: 'VivArcDi Light' },
  { id: 'vivarcdi-pink', name: 'VivArcDi Pink' },
  { id: 'vivarcdi-green', name: 'VivArcDi Green' },
  { id: 'vivarcdi-dark', name: 'VivArcDi Dark' },
  { id: 'vivarcdi-pure-dark', name: 'VivArcDi Pure Dark' },
];

export { THEME_COMMAND };

export class ThemesSection implements SettingsSection {
  public readonly id = 'themes';
  public readonly title = 'Themes';
  public readonly description = 'The VivArcDi themes for Vivaldi. The installer adds them with theme apply.';

  /**
   * Draws the five themes as cards, marks the current one and, when Vivaldi accepts the write,
   * selects a theme on click; otherwise it names the command that does.
   *
   * @param host Empty element below the title and description.
   * @param services What the section may use.
   */
  public render(host: HTMLElement, services: SettingsServices): void {
    const group = new CardGroup();
    const note = host.ownerDocument.createElement('p');
    const grid = host.ownerDocument.createElement('div');
    const cards: Card[] = THEMES.map(({ id, name }) => ({ id, name, preview: (preview): void => preview.setAttribute('data-vivarcdi-theme', id) }));
    group.render(grid, cards, '', (id) => this.#choose(id, group, note, services));
    host.append(grid, note);
    void this.#markCurrent(group, services);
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
