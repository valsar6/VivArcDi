import { CapturePageAction } from "./CapturePageAction.js";
import { PanelIcons } from "./PanelIcons.js";
import { panelButton, setPanelDisabled } from "./PanelMenu.js";
import { showPanelReason } from "./PanelReason.js";
import { PANEL_LOGS, PANEL_TEXTS } from "./PanelTexts.js";
import { QrCodePageAction } from "./QrCodePageAction.js";
import { SharePageAction } from "./SharePageAction.js";
import { TranslatePageAction } from "./TranslatePageAction.js";
const ACTION_ATTRIBUTE = "data-vivarcdi-page-action";
const PAGE_ACTIONS_ROW_ATTRIBUTE = "data-vivarcdi-page-actions";
const TAB_UNREAD = "could not read the tab of the page actions";
const LOOKS = {
  share: { name: PANEL_TEXTS.share, icon: PanelIcons.share },
  qr: { name: PANEL_TEXTS.qrCode, icon: PanelIcons.qrCode },
  translate: { name: PANEL_TEXTS.translate, icon: PanelIcons.translate },
  capture: { name: PANEL_TEXTS.capture, icon: PanelIcons.capture }
};
function actionsOf(host, parts) {
  const view = host.document.defaultView;
  const navigator = view?.navigator;
  const close = () => host.close();
  const { pageTools, logger, captureButton } = parts;
  return [
    new SharePageAction({
      ...parts,
      share: navigator?.share?.bind(navigator),
      menu: host.menu,
      status: host.status,
      close
    }),
    new QrCodePageAction({
      document: host.document,
      pageTools,
      status: host.status,
      clipboard: navigator?.clipboard,
      clipboardItem: view?.ClipboardItem,
      logger
    }),
    new TranslatePageAction({ ...parts, close }),
    new CapturePageAction(captureButton, close)
  ];
}
class PageActionsRow {
  #host;
  #actions;
  #log;
  #tab = null;
  #slot = null;
  #stopped = false;
  /**
   * The page actions section of the panel: one button per action, ready once the tab is read.
   *
   * @param host The panel of this opening.
   * @param actions The actions, in order.
   * @param log The logger, and the actions already reported as off.
   */
  constructor(host, actions, log) {
    this.#host = host;
    this.#actions = actions;
    this.#log = log;
  }
  /**
   * Draws the buttons at once and names them for the tab when it is read.
   *
   * @param slot The section of the panel.
   */
  start(slot) {
    const row = this.#host.document.createElement("div");
    const drawn = this.#actions.map((action) => this.#draw(action));
    row.append(...drawn.map(({ button }) => button));
    if (drawn.length > 0) {
      row.setAttribute(PAGE_ACTIONS_ROW_ATTRIBUTE, "");
    }
    slot.append(row);
    this.#slot = slot;
    drawn.forEach(({ action, button }) => {
      action.mount?.({ button, slot });
      this.#turnOffIfUnavailable(action, button);
    });
    void this.#readTab(drawn);
  }
  /**
   * Drops the answers still on their way.
   */
  stop() {
    this.#stopped = true;
    this.#actions.forEach((action) => action.unmount?.());
  }
  /**
   * @returns Whether an action had something open under the row, now closed.
   */
  dismissInner() {
    return this.#actions.some((action) => action.dismiss?.() === true);
  }
  #draw(action) {
    const { name: label, icon } = LOOKS[action.id];
    const button = panelButton(this.#host.document, label, () => this.#activate(action, button));
    button.setAttribute(ACTION_ATTRIBUTE, action.id);
    button.innerHTML = icon;
    const name = this.#host.document.createElement("span");
    name.textContent = label;
    button.append(name);
    return { action, button, name };
  }
  async #readTab(drawn) {
    try {
      const tab = await this.#host.tab();
      if (this.#stopped || tab === void 0) return;
      this.#tab = tab;
      drawn.forEach(({ action, button, name }) => {
        const label = action.label(tab);
        button.setAttribute("aria-label", label);
        name.textContent = label;
      });
    } catch (error) {
      this.#log.logger.error(TAB_UNREAD, error);
    }
  }
  #activate(action, button) {
    if (this.#tab === null || this.#turnOffIfUnavailable(action, button)) return;
    void this.#follow(action.run(this.#tab));
  }
  async #follow(outcome) {
    if (await outcome === "close" && !this.#stopped) {
      this.#host.close();
    }
  }
  #turnOffIfUnavailable(action, button) {
    const reason = action.unavailable();
    if (reason === null) return false;
    setPanelDisabled(button, reason.tooltip);
    if (this.#slot !== null) showPanelReason(button, reason.tooltip, this.#slot);
    if (!this.#log.warned.has(action.id)) {
      this.#log.warned.add(action.id);
      this.#log.logger.warn(PANEL_LOGS.pageActionOff(action.id, reason.missing));
    }
    return true;
  }
}
function pageActionsSection(parts) {
  const log = { logger: parts.logger, warned: /* @__PURE__ */ new Set() };
  return (host) => new PageActionsRow(host, actionsOf(host, parts), log);
}
export {
  PAGE_ACTIONS_ROW_ATTRIBUTE,
  PageActionsRow,
  pageActionsSection
};
