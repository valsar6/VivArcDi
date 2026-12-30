import type { BrowserPageTools } from '../../../core/browser/BrowserPageTools.js';
import type { BrowserTabs } from '../../../core/browser/BrowserTabs.js';
import type { Logger } from '../../../core/support/Logger.js';
import type { CopyLinkAction } from '../CopyLinkAction.js';
import { CapturePageAction } from './CapturePageAction.js';
import type { PageAction, PageActionId, PageActionOutcome } from './PageAction.js';
import { PanelIcons } from './PanelIcons.js';
import { panelButton, setPanelDisabled } from './PanelMenu.js';
import { showPanelReason } from './PanelReason.js';
import { PANEL_LOGS, PANEL_TEXTS } from './PanelTexts.js';
import { QrCodePageAction } from './QrCodePageAction.js';
import { SharePageAction } from './SharePageAction.js';
import type { PanelHost, PanelSection, PanelSectionFactory } from './SiteControlsPanel.js';
import { TranslatePageAction } from './TranslatePageAction.js';
import type { TranslatedTabs } from './TranslatePageAction.js';

const ACTION_ATTRIBUTE = 'data-vivarcdi-page-action';
export const PAGE_ACTIONS_ROW_ATTRIBUTE = 'data-vivarcdi-page-actions';
const TAB_UNREAD = 'could not read the tab of the page actions';

const LOOKS: Record<PageActionId, { name: string; icon: string }> = {
  share: { name: PANEL_TEXTS.share, icon: PanelIcons.share },
  qr: { name: PANEL_TEXTS.qrCode, icon: PanelIcons.qrCode },
  translate: { name: PANEL_TEXTS.translate, icon: PanelIcons.translate },
  capture: { name: PANEL_TEXTS.capture, icon: PanelIcons.capture },
};

export interface PageActionsParts {
  pageTools: Pick<BrowserPageTools, 'canMakeQrCode' | 'qrCode' | 'canTranslate' | 'revertTranslation'>;
  /** The translated tabs of the window, followed from the start of the module. */
  translated: Pick<TranslatedTabs, 'has'>;
  tabs: Pick<BrowserTabs, 'create'>;
  /** The Copy link of the address field, for the menu of Share. */
  copyLink: Pick<CopyLinkAction, 'run'>;
  /** Vivaldi's capture button of the status bar, null while it is not drawn. */
  captureButton: () => HTMLElement | null;
  /** Vivaldi's Translate button of the address field, null while it is not drawn. */
  translateButton: () => HTMLElement | null;
  logger: Logger;
}

interface RowLog {
  logger: Logger;
  /** The actions already reported as off in this window. */
  warned: Set<PageActionId>;
}

interface Drawn {
  action: PageAction;
  button: HTMLElement;
  name: HTMLElement;
}

function actionsOf(host: PanelHost, parts: PageActionsParts): PageAction[] {
  const view = host.document.defaultView;
  const navigator = view?.navigator;
  const close = (): void => host.close();
  const { pageTools, logger, captureButton } = parts;
  return [
    new SharePageAction({
      ...parts,
      share: navigator?.share?.bind(navigator),
      menu: host.menu,
      status: host.status,
      close,
    }),
    new QrCodePageAction({
      document: host.document,
      pageTools,
      status: host.status,
      clipboard: navigator?.clipboard,
      clipboardItem: view?.ClipboardItem,
      logger,
    }),
    new TranslatePageAction({ ...parts, close }),
    new CapturePageAction(captureButton, close),
  ];
}

export class PageActionsRow implements PanelSection {
  #host: PanelHost;
  #actions: readonly PageAction[];
  #log: RowLog;
  #tab: chrome.tabs.Tab | null = null;
  #slot: HTMLElement | null = null;
  #stopped = false;

  /**
   * The page actions section of the panel: one button per action, ready once the tab is read.
   *
   * @param host The panel of this opening.
   * @param actions The actions, in order.
   * @param log The logger, and the actions already reported as off.
   */
  constructor(host: PanelHost, actions: readonly PageAction[], log: RowLog) {
    this.#host = host;
    this.#actions = actions;
    this.#log = log;
  }

  /**
   * Draws the buttons at once and names them for the tab when it is read.
   *
   * @param slot The section of the panel.
   */
  public start(slot: HTMLElement): void {
    const row = this.#host.document.createElement('div');
    const drawn = this.#actions.map((action) => this.#draw(action));
    row.append(...drawn.map(({ button }) => button));
    if (drawn.length > 0) {
      row.setAttribute(PAGE_ACTIONS_ROW_ATTRIBUTE, '');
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
  public stop(): void {
    this.#stopped = true;
    this.#actions.forEach((action) => action.unmount?.());
  }

  /**
   * @returns Whether an action had something open under the row, now closed.
   */
  public dismissInner(): boolean {
    return this.#actions.some((action) => action.dismiss?.() === true);
  }

  #draw(action: PageAction): Drawn {
    const { name: label, icon } = LOOKS[action.id];
    const button: HTMLElement = panelButton(this.#host.document, label, () => this.#activate(action, button));
    button.setAttribute(ACTION_ATTRIBUTE, action.id);
    button.innerHTML = icon;
    const name = this.#host.document.createElement('span');
    name.textContent = label;
    button.append(name);
    return { action, button, name };
  }

  async #readTab(drawn: readonly Drawn[]): Promise<void> {
    try {
      const tab = await this.#host.tab();
      if (this.#stopped || tab === undefined) return;
      this.#tab = tab;
      drawn.forEach(({ action, button, name }) => {
        const label = action.label(tab);
        button.setAttribute('aria-label', label);
        name.textContent = label;
      });
    } catch (error) {
      this.#log.logger.error(TAB_UNREAD, error);
    }
  }

  #activate(action: PageAction, button: HTMLElement): void {
    if (this.#tab === null || this.#turnOffIfUnavailable(action, button)) return;
    void this.#follow(action.run(this.#tab));
  }

  async #follow(outcome: Promise<PageActionOutcome> | PageActionOutcome): Promise<void> {
    if ((await outcome) === 'close' && !this.#stopped) {
      this.#host.close();
    }
  }

  #turnOffIfUnavailable(action: PageAction, button: HTMLElement): boolean {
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

/**
 * Builds the page actions section. Call it once per window: it remembers which actions it reported.
 *
 * @param parts The services the four actions use.
 * @returns The factory of the section, called at every opening of the panel.
 */
export function pageActionsSection(parts: PageActionsParts): PanelSectionFactory {
  const log: RowLog = { logger: parts.logger, warned: new Set() };
  return (host) => new PageActionsRow(host, actionsOf(host, parts), log);
}
