import { MENU_ITEM_ATTRIBUTE } from '../../shared/library/LibraryEntries.js';
import type { LibraryEntry } from '../../shared/library/LibraryEntries.js';
import { LIBRARY_WAVES_REASON_ID, SETTINGS_LABEL, SettingsControls } from './SettingsControls.js';
import type { SettingsControlsDependencies } from './SettingsControls.js';

export class SettingsLibraryEntry implements LibraryEntry {
  public readonly id = 'settings';

  #deps: SettingsControlsDependencies;
  #controls: SettingsControls | null = null;

  /**
   * The VivArcDi Settings item of the Library menu: the same element as the panel bar button, with
   * its text visible and the wave picker beside it. The menu stays open while the picker is.
   *
   * @param dependencies The opener, the logger and the waves service.
   */
  constructor(dependencies: SettingsControlsDependencies) {
    this.#deps = dependencies;
  }

  /**
   * @param close Closes the Library menu before the page opens.
   * @returns The item, with the menu mark on its main button.
   */
  public render(close: () => void): HTMLElement {
    this.release();
    const controls = new SettingsControls(this.#deps, {
      reasonId: LIBRARY_WAVES_REASON_ID,
      text: SETTINGS_LABEL,
      beforeOpen: close,
    });
    this.#controls = controls;
    const container = controls.build();
    const button = container.querySelector('button');
    if (button !== null) {
      button.setAttribute(MENU_ITEM_ATTRIBUTE, this.id);
      button.setAttribute('role', 'menuitem');
    }
    return container;
  }

  /**
   * @param target A node that took a pointer or a key.
   * @returns Whether it belongs to the wave picker beside the item.
   */
  public owns(target: EventTarget | null): boolean {
    return this.#controls?.contains(target) ?? false;
  }

  /** Stops the controls and closes the wave picker. */
  public release(): void {
    this.#controls?.stop();
    this.#controls = null;
  }
}
