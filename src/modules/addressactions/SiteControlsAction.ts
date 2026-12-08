import type { AddressAction } from './AddressAction.js';
import { AddressIcons } from './AddressIcons.js';
import type { SiteControlsPopupWindow } from './popups/SiteControlsPopupWindow.js';

export class SiteControlsAction implements AddressAction {
  public readonly id = 'siteControls';
  public readonly label = 'Site controls';
  public readonly icon = AddressIcons.siteControls;
  public readonly needsAddress = true;
  #find: () => HTMLElement | null;
  #window: Pick<SiteControlsPopupWindow, 'toggle'>;

  /**
   * Opens the site controls panel in its popup window, under the button that was clicked.
   *
   * @param find Finds the native site info button, without which the action does nothing.
   * @param window The popup window of the panel.
   */
  constructor(find: () => HTMLElement | null, window: Pick<SiteControlsPopupWindow, 'toggle'>) {
    this.#find = find;
    this.#window = window;
  }

  /**
   * Opens or closes the popup window, if the native button is still there.
   *
   * @param anchor The button that was clicked.
   * @param byKeyboard True when the keyboard activated it.
   */
  public run(anchor: HTMLElement, byKeyboard?: boolean): void {
    if (this.#find() !== null) {
      this.#window.toggle(anchor, byKeyboard);
    }
  }
}
