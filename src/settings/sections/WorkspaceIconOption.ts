import type { WindowPrefsApi } from '../../modules/settingspage/bridge/WindowPrefsProtocol.js';
import { WORKSPACE_NAME_PREF } from '../../shared/spaces/WorkspaceNamePref.js';
import type { SettingsSection } from '../SettingsSection.js';
import type { SettingsServices } from '../SettingsServices.js';
import { CommandRunner } from '../commands/CommandRunner.js';
import { SAVE_FAILED_TEXT, WriteWindowPrefCommand } from '../commands/WriteWindowPrefCommand.js';
import { SettingsCard } from '../widgets/SettingsCard.js';
import { SwitchRow } from '../widgets/SwitchRow.js';

export const OPTION_LABEL = 'Show only the icon of the workspace';
export const OPTION_EXPLANATION = 'The workspace button shows its icon and hides its name, whatever the tab bar position.';
export const PRIVATE_REASON = 'This option cannot be changed in a private window.';
export const UNAVAILABLE_REASON = 'Vivaldi does not offer this preference in this version, so it cannot be changed here.';
export { SAVE_FAILED_TEXT };

/** The switch "Show only the icon of the workspace" of the Tab bar section; checked means `show_name` is `false`. */
export class WorkspaceIconOption implements SettingsSection {
  public readonly id = 'tab-bar';
  public readonly title = 'Tab bar';
  public readonly description = 'Choose how the workspace button looks.';
  public readonly tab = 'look';

  readonly #prefs: WindowPrefsApi;

  /** @param prefs The window preferences, over the bridge. */
  constructor(prefs: WindowPrefsApi) {
    this.#prefs = prefs;
  }

  /**
   * @param host Element that receives the option.
   * @param services What the section may use.
   */
  public render(host: HTMLElement, services: SettingsServices): void {
    void this.#draw(host, services).catch((error: unknown) => services.logger.error('the workspace icon option cannot be drawn', error));
  }

  async #draw(host: HTMLElement, services: SettingsServices): Promise<void> {
    const value = await this.#read(services);
    const known = typeof value === 'boolean';
    const reason = services.priv ? PRIVATE_REASON : known ? '' : UNAVAILABLE_REASON;
    const staging = host.ownerDocument.createElement('div');
    const toggle = SwitchRow.render(staging, {
      label: OPTION_LABEL,
      explanation: OPTION_EXPLANATION,
      checked: value === false,
      disabled: reason !== '',
      ...(reason === '' ? {} : { reason }),
      onChange: (checked: boolean): void => void this.#write(toggle, checked, services),
    });
    SettingsCard.render(host, [toggle.parentElement as HTMLElement]);
  }

  async #read(services: SettingsServices): Promise<unknown> {
    try {
      return await this.#prefs.get(WORKSPACE_NAME_PREF);
    } catch (error) {
      services.logger.warn('the workspace icon preference cannot be read', error);
      return undefined;
    }
  }

  async #write(toggle: HTMLElement, checked: boolean, services: SettingsServices): Promise<void> {
    const command = new WriteWindowPrefCommand(this.#prefs, WORKSPACE_NAME_PREF, !checked);
    const view = { show: (message: string): void => SwitchRow.setNote(toggle, message), restore: (): void => SwitchRow.setChecked(toggle, !checked) };
    await new CommandRunner(services.logger).run(command, view);
  }
}
