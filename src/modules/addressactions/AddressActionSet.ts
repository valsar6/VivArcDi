import type { ModuleContext } from '../../core/boot/Module.js';
import type { Toast } from '../../core/dom/Toast.js';
import { UrlCopier } from '../../shared/clipboard/UrlCopier.js';
import type { AddressAction } from './AddressAction.js';
import type { AddressActionsOptions } from './AddressActionsOptions.js';
import { CopyLinkAction } from './CopyLinkAction.js';
import { SiteControlsAction } from './SiteControlsAction.js';

export const SITE_INFO_MISSING = 'the site info button was not found: the site controls button is off';

export class AddressActionSet {
  #copyLink: AddressAction | null;
  #siteControls: AddressAction | null;
  #find: () => HTMLElement | null;

  /**
   * The actions that the options turn on and that can work now: site controls only while Vivaldi
   * draws its native button.
   *
   * @param context What the module may use.
   * @param toast Confirms a copy.
   */
  constructor({ document, selectors, tabs, logger, options }: ModuleContext<AddressActionsOptions>, toast: Toast) {
    this.#find = (): HTMLElement | null => document.querySelector<HTMLElement>(selectors.get('siteInfoButton'));
    const clipboard = document.defaultView?.navigator.clipboard;
    this.#copyLink = options.copyLink ? new CopyLinkAction(UrlCopier.for(tabs, document, clipboard), toast, logger) : null;
    this.#siteControls = options.siteControls ? new SiteControlsAction(this.#find) : null;
    if (this.#siteControls !== null && this.#find() === null) {
      logger.warn(SITE_INFO_MISSING);
    }
  }

  /**
   * @returns The actions to draw now, in order.
   */
  public current(): AddressAction[] {
    const site = this.#find() === null ? null : this.#siteControls;
    return [this.#copyLink, site].filter((action) => action !== null);
  }
}
