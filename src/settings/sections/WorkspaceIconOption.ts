import type { WindowPrefsApi } from '../../modules/settingspage/bridge/WindowPrefsProtocol.js';
import { WORKSPACE_NAME_PREF } from '../../shared/spaces/WorkspaceNamePref.js';
import type { SettingsSection } from '../SettingsSection.js';
import type { SettingsServices } from '../SettingsServices.js';
import { CheckboxRow } from '../widgets/CheckboxRow.js';

export const OPTION_STATUS_ATTRIBUTE = 'data-vivarcdi-status';
export const OPTION_LABEL = 'Show only the icon of the workspace';
export const OPTION_EXPLANATION = 'The workspace button shows its icon and hides its name, whatever the tab bar position.';
export const PRIVATE_REASON = 'This option cannot be changed in a private window.';
export const UNAVAILABLE_REASON = 'Vivaldi does not offer this preference in this version, so it cannot be changed here.';
export const SAVE_FAILED_TEXT = 'The preference could not be saved.';

/** The checkbox "Show only the icon of the workspace" of the Tab bar section; checked means `show_name` is `false`. */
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
    let input: HTMLInputElement | null = null;
    const row = new CheckboxRow({
      label: OPTION_LABEL,
      explanation: OPTION_EXPLANATION,
      checked: value === false,
      disabled: reason !== '',
      onChange: (checked: boolean): void => void this.#write(input, status, checked),
    });
    input = row.render(slot);
  }

  async #read(services: SettingsServices): Promise<unknown> {
    try {
      return await this.#prefs.get(WORKSPACE_NAME_PREF);
    } catch (error) {
      services.logger.warn('the workspace icon preference cannot be read', error);
      return undefined;
    }
  }

  async #write(input: HTMLInputElement | null, status: HTMLElement, checked: boolean): Promise<void> {
    try {
      await this.#prefs.set(WORKSPACE_NAME_PREF, !checked);
      status.textContent = '';
    } catch (error) {
      status.textContent = error instanceof Error && error.message !== '' ? error.message : SAVE_FAILED_TEXT;
      if (input !== null) {
        input.checked = !checked;
      }
    }
  }
}
