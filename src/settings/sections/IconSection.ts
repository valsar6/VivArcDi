import type { CopyStrategy } from '../../shared/clipboard/TextCopier.js';
import { APP_ICONS, ICON_COMMAND } from '../AppIcons.js';
import { CommandRunner } from '../commands/CommandRunner.js';
import { CopyTextCommand } from '../commands/CopyTextCommand.js';
import type { SettingsSection } from '../SettingsSection.js';
import type { SettingsServices } from '../SettingsServices.js';
import { CardGroup } from '../widgets/CardGroup.js';

export class IconSection implements SettingsSection {
  public readonly id = 'icon';
  public readonly title = 'App icon';
  public readonly description = 'The application icon of VivArcDi. This page only shows the command that applies it.';
  public readonly tab = 'look';

  readonly #copier: CopyStrategy;

  /** @param copier Puts the command on the clipboard. */
  constructor(copier: CopyStrategy) {
    this.#copier = copier;
  }

  /**
   * Draws one radio card per application icon, the command for the chosen one and a **Copy**
   * button. The choice lives only in this section: nothing is written and nothing is run.
   *
   * @param host Empty element below the title and description.
   * @param services What the section may use.
   */
  public render(host: HTMLElement, services: SettingsServices): void {
    const document = host.ownerDocument;
    const grid = document.createElement('div');
    const command = document.createElement('pre');
    const copy = document.createElement('button');
    copy.setAttribute('type', 'button');
    copy.setAttribute('data-vivarcdi-copy', '');
    copy.textContent = 'Copy';
    let chosen = APP_ICONS[0]?.id ?? '';
    const group = new CardGroup();
    const show = (id: string): void => {
      chosen = id;
      command.textContent = ICON_COMMAND(id);
      group.mark(id);
    };
    const cards = APP_ICONS.map(({ id, name, image }) => ({
      id,
      name,
      preview: (preview: HTMLElement): void => {
        const picture = document.createElement('img');
        picture.setAttribute('src', image);
        picture.setAttribute('alt', '');
        preview.append(picture);
      },
    }));
    group.render(grid, cards, chosen, show);
    command.textContent = ICON_COMMAND(chosen);
    copy.addEventListener('click', () => void this.#copy(chosen, copy, services));
    host.append(grid, command, copy);
  }

  async #copy(id: string, button: HTMLElement, services: SettingsServices): Promise<void> {
    const view = { show: (message: string): void => void (button.textContent = message), restore: (): void => undefined };
    await new CommandRunner(services.logger).run(new CopyTextCommand(this.#copier, ICON_COMMAND(id), services.logger), view);
  }
}
