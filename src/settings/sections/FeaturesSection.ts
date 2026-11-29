import { CommandRunner } from '../commands/CommandRunner.js';
import { ToggleModuleCommand } from '../commands/ToggleModuleCommand.js';
import { SwitchRow } from '../widgets/SwitchRow.js';
import type { SettingsSection } from '../SettingsSection.js';
import type { SettingsServices } from '../SettingsServices.js';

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
    for (const feature of features) {
      this.#row(host, feature, choices.modules[feature.id] ?? feature.enabled, services);
    }
  }

  #row(host: HTMLElement, feature: FeatureEntry, checked: boolean, services: SettingsServices): void {
    const toggle = SwitchRow.render(host, {
      label: feature.name,
      explanation: feature.explanation,
      checked,
      disabled: services.priv,
      onChange: (value): void => {
        const command = new ToggleModuleCommand(services.choices, feature.id, value);
        const view = { show: (): void => undefined, restore: (): void => SwitchRow.setChecked(toggle, !value) };
        void new CommandRunner(services.logger).run(command, view);
      },
    });
  }
}
