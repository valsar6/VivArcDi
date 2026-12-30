import { CommandRunner } from '../commands/CommandRunner.js';
import { ToggleModuleCommand } from '../commands/ToggleModuleCommand.js';
import { GROUP_IDS, GROUP_STYLES, groupOf } from '../FeatureGroups.js';
import type { GroupId } from '../FeatureGroups.js';
import { FeatureIcon } from '../widgets/FeatureIcon.js';
import { SettingsCard } from '../widgets/SettingsCard.js';
import { SwitchRow } from '../widgets/SwitchRow.js';
import type { SettingsSection } from '../SettingsSection.js';
import type { SettingsServices } from '../SettingsServices.js';

export const GROUP_TITLE_ATTRIBUTE = 'data-vivarcdi-group-title';

/** One module of `config.json` as the page shows it. */
export interface FeatureEntry {
  readonly id: string;
  readonly name: string;
  readonly explanation: string;
  readonly enabled: boolean;
}

/** Where the section learns which modules exist. */
export interface FeatureSource {
  read(): Promise<readonly FeatureEntry[]>;
}

export class FeaturesSection implements SettingsSection {
  public readonly id = 'features';
  public readonly title = 'Features';
  public readonly description = 'Switch a feature on or off. A change applies the next time Vivaldi starts.';
  public readonly tab = 'features';

  #source: FeatureSource;

  /**
   * One switch per module of `config.json`; a switch writes only the module's `enabled` choice.
   *
   * @param source The modules to list.
   */
  constructor(source: FeatureSource) {
    this.#source = source;
  }

  /**
   * @param host Empty element below the title and description.
   * @param services What the section may use.
   */
  public render(host: HTMLElement, services: SettingsServices): void {
    this.#draw(host, services).catch((error: unknown) => services.logger.warn('Cannot list the features', error));
  }

  async #draw(host: HTMLElement, services: SettingsServices): Promise<void> {
    const [features, choices] = await Promise.all([this.#source.read(), services.choices.read()]);
    for (const group of GROUP_IDS) {
      const members = features.filter((feature) => groupOf(feature.id) === group);
      if (members.length > 0) {
        this.#card(host, group, members.map((feature) => this.#row(host, feature, choices.modules[feature.id] ?? feature.enabled, services)));
      }
    }
  }

  #card(host: HTMLElement, group: GroupId, rows: HTMLElement[]): void {
    const title = host.ownerDocument.createElement('span');
    title.setAttribute(GROUP_TITLE_ATTRIBUTE, '');
    title.textContent = GROUP_STYLES[group].name;
    const block = host.ownerDocument.createElement('div');
    block.append(title);
    SettingsCard.render(block, rows);
    host.append(block);
  }

  #row(host: HTMLElement, feature: FeatureEntry, checked: boolean, services: SettingsServices): HTMLElement {
    const staging = host.ownerDocument.createElement('div');
    const toggle = SwitchRow.render(staging, {
      label: feature.name,
      explanation: feature.explanation,
      checked,
      disabled: services.priv,
      icon: FeatureIcon.render(staging, groupOf(feature.id)),
      onChange: (value): void => {
        const command = new ToggleModuleCommand(services.choices, feature.id, value);
        const view = { show: (): void => undefined, restore: (): void => SwitchRow.setChecked(toggle, !value) };
        void new CommandRunner(services.logger).run(command, view);
      },
    });
    return toggle.parentElement as HTMLElement;
  }
}
