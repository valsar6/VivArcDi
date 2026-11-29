import type { WindowPrefsApi } from '../../modules/settingspage/bridge/WindowPrefsProtocol.js';
import { WORKSPACE_NAME_PREF } from '../../shared/spaces/WorkspaceNamePref.js';
import type { SettingsSection } from '../SettingsSection.js';
import type { SettingsServices } from '../SettingsServices.js';
import { CommandRunner } from '../commands/CommandRunner.js';
import { SAVE_FAILED_TEXT, WriteWindowPrefCommand } from '../commands/WriteWindowPrefCommand.js';
import { SwitchRow } from '../widgets/SwitchRow.js';

export const OPTION_STATUS_ATTRIBUTE = 'data-vivarcdi-status';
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
    const status = host.ownerDocument.createElement('p');
    status.setAttribute(OPTION_STATUS_ATTRIBUTE, '');
    const slot = host.ownerDocument.createElement('div');
    host.append(slot, status);
    void this.#draw(slot, status, services).catch((error: unknown) => services.logger.error('the workspace icon option cannot be drawn', error));
  }

  async #draw(slot: HTMLElement, status: HTMLElement, services: SettingsServices): Promise<void> {
    const value = await this.#read(services);
    const known = typeof value === 'boolean';
    const reason = services.priv ? PRIVATE_REASON : known ? '' : UNAVAILABLE_REASON;
    status.textContent = reason;
    const toggle = SwitchRow.render(slot, {
      label: OPTION_LABEL,
      explanation: OPTION_EXPLANATION,
      checked: value === false,
      disabled: reason !== '',
      onChange: (checked: boolean): void => void this.#write(toggle, status, checked, services),
    });
  }

  async #read(services: SettingsServices): Promise<unknown> {
    try {
      return await this.#prefs.get(WORKSPACE_NAME_PREF);
    } catch (error) {
      services.logger.warn('the workspace icon preference cannot be read', error);
      return undefined;
    }
  }

  async #write(toggle: HTMLElement, status: HTMLElement, checked: boolean, services: SettingsServices): Promise<void> {
    const command = new WriteWindowPrefCommand(this.#prefs, WORKSPACE_NAME_PREF, !checked);
    const view = { show: (message: string): void => void (status.textContent = message), restore: (): void => SwitchRow.setChecked(toggle, !checked) };
    await new CommandRunner(services.logger).run(command, view);
  }
}
