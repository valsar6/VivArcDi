import { nativeClick } from '../../shared/dom/NativeClick.js';
import type { AddressAction } from './AddressAction.js';
import { AddressIcons } from './AddressIcons.js';

export class SiteControlsAction implements AddressAction {
  public readonly id = 'siteControls';
  public readonly label = 'Site controls';
  public readonly icon = AddressIcons.siteControls;
  public readonly needsAddress = true;
  #find: () => HTMLElement | null;

  /**
   * Opens the site info popup of Vivaldi by pressing its native button.
   *
   * @param find Finds the native button that listens to the pointer.
   */
  constructor(find: () => HTMLElement | null) {
    this.#find = find;
  }

  /**
   * Presses the native button, if it is still there.
   */
  public run(): void {
    const native = this.#find();
    if (native !== null) {
      nativeClick(native);
    }
  }
}
