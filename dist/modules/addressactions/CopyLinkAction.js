import { COPIED_TEXT, FAILED_TEXT } from "../../shared/clipboard/CopyTexts.js";
import { AddressIcons } from "./AddressIcons.js";
class CopyLinkAction {
  id = "copyLink";
  label = "Copy link";
  icon = AddressIcons.copyLink;
  needsAddress = true;
  #copier;
  #toast;
  #logger;
  /**
   * Copies the address of the active tab and confirms it with a toast.
   *
   * @param copier Copies the address of the active tab.
   * @param toast Shows `Copied` or `Copy failed`.
   * @param logger Receives the error of a failed copy.
   */
  constructor(copier, toast, logger) {
    this.#copier = copier;
    this.#toast = toast;
    this.#logger = logger;
  }
  /**
   * Copies the address and shows the result.
   *
   * @returns Resolves when the toast is shown; never rejects.
   */
  async run() {
    try {
      await this.#copier.copyActive();
      this.#toast.show(COPIED_TEXT);
    } catch (error) {
      this.#logger.error("Could not copy the address of the active tab", error);
      this.#toast.show(FAILED_TEXT);
    }
  }
}
export {
  CopyLinkAction
};
