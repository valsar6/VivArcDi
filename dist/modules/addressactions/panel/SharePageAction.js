import { PANEL_FAILURES, PANEL_ITEMS, PANEL_TEXTS } from "./PanelTexts.js";
const CANCELLED = "AbortError";
const SHARE_FAILED = "could not share the page";
const EMAIL_FAILED = "could not open the email";
class SharePageAction {
  id = "share";
  #parts;
  #place = null;
  /**
   * Shares the page with the system sheet, or offers to copy or email its address.
   *
   * @param parts The share sheet, the menu of the panel and what its items use.
   */
  constructor(parts) {
    this.#parts = parts;
  }
  /**
   * @returns The name of the button.
   */
  label() {
    return PANEL_TEXTS.share;
  }
  /**
   * @returns Null: without a share sheet there is the menu.
   */
  unavailable() {
    return null;
  }
  /**
   * @param place Where the fallback menu opens.
   */
  mount(place) {
    this.#place = place;
  }
  /**
   * @param tab The tab of the panel.
   * @returns `close` once the share sheet was asked for, `stay` with the fallback menu.
   */
  run(tab) {
    const title = tab.title ?? "";
    const url = tab.url || tab.pendingUrl || "";
    if (this.#parts.share === void 0) {
      this.#offer(title, url);
      return "stay";
    }
    void this.#share(this.#parts.share, { title, url });
    return "close";
  }
  async #share(share, data) {
    try {
      await share(data);
    } catch (error) {
      if (error.name !== CANCELLED) this.#fail(SHARE_FAILED, PANEL_FAILURES.share, error);
    }
  }
  #offer(title, url) {
    if (this.#place === null) return;
    const { button, slot } = this.#place;
    this.#parts.menu.toggle({
      kind: "share",
      opener: button,
      within: slot,
      items: [
        { id: "copy-link", label: PANEL_ITEMS["copy-link"], run: () => this.#copy() },
        { id: "email", label: PANEL_ITEMS.email, run: () => this.#email(title, url) }
      ]
    });
  }
  #copy() {
    void this.#parts.copyLink.run();
    this.#parts.close();
  }
  #email(title, url) {
    const address = `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(url)}`;
    this.#parts.tabs.create({ url: address }).then(
      () => this.#parts.close(),
      (error) => this.#fail(EMAIL_FAILED, PANEL_FAILURES.email, error)
    );
  }
  #fail(log, said, error) {
    this.#parts.logger.error(log, error);
    this.#parts.status.say(said);
  }
}
export {
  SharePageAction
};
