import type { Toast } from '../../core/dom/Toast.js';
import type { Logger } from '../../core/support/Logger.js';
import { COPIED_TEXT, FAILED_TEXT } from '../../shared/clipboard/CopyTexts.js';
import type { UrlCopier } from '../../shared/clipboard/UrlCopier.js';
import type { AddressAction } from './AddressAction.js';
import { AddressIcons } from './AddressIcons.js';

export class CopyLinkAction implements AddressAction {
  public readonly id = 'copyLink';
  public readonly label = 'Copy link';
  public readonly icon = AddressIcons.copyLink;
  public readonly needsAddress = true;
  #copier: Pick<UrlCopier, 'copyActive'>;
  #toast: Pick<Toast, 'show'>;
  #logger: Logger;

  /**
   * Copies the address of the active tab and confirms it with a toast.
   *
   * @param copier Copies the address of the active tab.
   * @param toast Shows `Copied` or `Copy failed`.
   * @param logger Receives the error of a failed copy.
   */
  constructor(copier: Pick<UrlCopier, 'copyActive'>, toast: Pick<Toast, 'show'>, logger: Logger) {
    this.#copier = copier;
    this.#toast = toast;
    this.#logger = logger;
  }

  /**
   * Copies the address and shows the result.
   *
   * @returns Resolves when the toast is shown; never rejects.
   */
  public async run(): Promise<void> {
    try {
      await this.#copier.copyActive();
      this.#toast.show(COPIED_TEXT);
    } catch (error) {
      this.#logger.error('Could not copy the address of the active tab', error);
      this.#toast.show(FAILED_TEXT);
    }
  }
}
