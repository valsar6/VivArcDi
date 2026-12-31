import type { PanelHost } from './SiteControlsPanel.js';
import { PanelIcons } from './PanelIcons.js';
import { panelButton, setPanelDisabled } from './PanelMenu.js';
import { PANEL_TEXTS } from './PanelTexts.js';
import type { WebPage } from './SiteSettingsRows.js';

const DIALOG_ATTRIBUTE = 'data-vivarcdi-site-data-dialog';
const TOP_ATTRIBUTE = 'data-vivarcdi-site-data-top';
const BACK_ATTRIBUTE = 'data-vivarcdi-site-data-back';
const HOST_ATTRIBUTE = 'data-vivarcdi-site-data-host';
const STATS_ATTRIBUTE = 'data-vivarcdi-site-data-stats';
const ROW_ATTRIBUTE = 'data-vivarcdi-site-data-row';
const COUNT_ATTRIBUTE = 'data-vivarcdi-site-data-count';
const REASON_ATTRIBUTE = 'data-vivarcdi-site-data-reason';
const STATUS_ATTRIBUTE = 'data-vivarcdi-site-data-status';
const ACTIONS_ATTRIBUTE = 'data-vivarcdi-site-data-actions';
const CLEAR_ATTRIBUTE = 'data-vivarcdi-site-data-clear';
const ALL_ATTRIBUTE = 'data-vivarcdi-site-data-all';
const LOADING_TEXT = PANEL_TEXTS.siteDataLoading;

type CountName = 'cookies' | 'storages';

export type SiteDataStatusKind = 'cleared' | 'failed' | null;

export interface SiteDataViewActions {
  back: () => void;
  clear: () => void;
  all: () => void;
}

export interface SiteDataDialogViewParts {
  host: PanelHost;
  page: WebPage;
  actions: SiteDataViewActions;
}

let reasons = 0;

function topOf(document: Document, back: () => void): { top: HTMLElement; button: HTMLElement } {
  const top = document.createElement('div');
  top.setAttribute(TOP_ATTRIBUTE, '');
  const button = panelButton(document, PANEL_TEXTS.back, back);
  button.setAttribute(BACK_ATTRIBUTE, '');
  button.setAttribute('title', PANEL_TEXTS.back);
  button.innerHTML = PanelIcons.back;
  const title = document.createElement('h2');
  title.textContent = PANEL_TEXTS.siteData;
  top.append(button, title);
  return { top, button };
}

function rowOf(
  document: Document,
  name: CountName,
  label: string,
  icon: string,
): { row: HTMLElement; count: HTMLElement } {
  const row = document.createElement('div');
  row.setAttribute(ROW_ATTRIBUTE, name);
  const glyph = document.createElement('span');
  glyph.innerHTML = icon;
  const text = document.createElement('span');
  text.textContent = label;
  const count = document.createElement('span');
  count.setAttribute(COUNT_ATTRIBUTE, '');
  count.textContent = LOADING_TEXT;
  row.append(glyph, text, count);
  return { row, count };
}

function statsOf(document: Document): { stats: HTMLElement; cookies: HTMLElement; storages: HTMLElement } {
  const stats = document.createElement('div');
  stats.setAttribute(STATS_ATTRIBUTE, '');
  const cookies = rowOf(document, 'cookies', PANEL_TEXTS.cookies, PanelIcons.siteData);
  const storages = rowOf(document, 'storages', PANEL_TEXTS.storages, PanelIcons.storage);
  stats.append(cookies.row, storages.row);
  return { stats, cookies: cookies.count, storages: storages.count };
}

function actionOf(
  document: Document,
  label: string,
  icon: string,
  run: () => void,
): { button: HTMLElement; name: HTMLElement } {
  const button = panelButton(document, label, run);
  button.innerHTML = icon;
  const name = document.createElement('span');
  name.textContent = label;
  button.append(name);
  return { button, name };
}

interface ActionButtons {
  box: HTMLElement;
  clear: HTMLElement;
  clearName: HTMLElement;
}

function actionsOf(document: Document, actions: SiteDataViewActions): ActionButtons {
  const box = document.createElement('div');
  box.setAttribute(ACTIONS_ATTRIBUTE, '');
  const clear = actionOf(document, PANEL_TEXTS.clearSiteData, PanelIcons.trash, actions.clear);
  clear.button.setAttribute(CLEAR_ATTRIBUTE, '');
  const all = actionOf(document, PANEL_TEXTS.allSiteData, PanelIcons.external, actions.all);
  all.button.setAttribute(ALL_ATTRIBUTE, '');
  box.append(clear.button, all.button);
  return { box, clear: clear.button, clearName: clear.name };
}

export class SiteDataDialogView {
  #box: HTMLElement;
  #root: HTMLElement;
  #back: HTMLElement;
  #reason: HTMLElement;
  #status: HTMLElement;
  #clear: HTMLElement;
  #clearName: HTMLElement;
  #cookies: HTMLElement;
  #storages: HTMLElement;

  /**
   * The DOM of the site data dialog: the overlay over the panel, without state.
   *
   * @param parts The panel, the page whose host name is shown and what the buttons do.
   */
  constructor({ host, page, actions }: SiteDataDialogViewParts) {
    const { document } = host;
    const top = topOf(document, actions.back);
    const hostName = document.createElement('div');
    hostName.setAttribute(HOST_ATTRIBUTE, '');
    hostName.setAttribute('title', page.hostname);
    hostName.textContent = page.hostname;
    const stats = statsOf(document);
    const reason = document.createElement('div');
    reason.setAttribute(REASON_ATTRIBUTE, '');
    reason.setAttribute('id', `vivarcdi-site-data-reason-${(reasons += 1)}`);
    reason.setAttribute('hidden', '');
    const status = document.createElement('div');
    status.setAttribute(STATUS_ATTRIBUTE, '');
    status.setAttribute('role', 'status');
    const buttons = actionsOf(document, actions);
    const box = document.createElement('div');
    box.setAttribute(DIALOG_ATTRIBUTE, '');
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', PANEL_TEXTS.siteData);
    box.append(top.top, hostName, stats.stats, reason, status, buttons.box);
    this.#box = box;
    this.#root = host.root;
    this.#back = top.button;
    this.#reason = reason;
    this.#status = status;
    this.#clear = buttons.clear;
    this.#clearName = buttons.clearName;
    this.#cookies = stats.cookies;
    this.#storages = stats.storages;
  }

  /**
   * Shows the dialog over the panel and gives the focus to Back.
   */
  public show(): void {
    this.#root.append(this.#box);
    this.#back.focus();
  }

  /**
   * Removes the dialog.
   */
  public remove(): void {
    this.#box.remove();
  }

  /**
   * Moves the focus back to Back, so that the keyboard stays in the panel after the page reloads.
   */
  public focusBack(): void {
    if (this.#back.ownerDocument.activeElement === this.#back) this.#back.blur();
    this.#back.focus({ preventScroll: true });
  }

  /**
   * @param cookies The cookie count.
   * @param storages The storage count.
   */
  public setCounts(cookies: number, storages: number): void {
    this.#cookies.textContent = String(cookies);
    this.#storages.textContent = String(storages);
  }

  /**
   * @param label The text of Clear.
   * @param reason Why Clear is off, null when it works, empty when off without a visible reason.
   */
  public setClear(label: string, reason: string | null): void {
    this.#setClearLabel(label);
    if (reason === null) {
      setPanelDisabled(this.#clear, null);
      this.#reason.textContent = '';
      this.#reason.setAttribute('hidden', '');
      this.#clear.removeAttribute('aria-describedby');
      return;
    }
    setPanelDisabled(this.#clear, reason === '' ? label : reason);
    this.#reason.textContent = reason;
    this.#reason.toggleAttribute('hidden', reason === '');
    if (reason === '') {
      this.#clear.removeAttribute('aria-describedby');
    } else {
      this.#clear.setAttribute('aria-describedby', this.#reason.getAttribute('id') ?? '');
    }
  }

  /**
   * @param text What the status line says.
   * @param kind The color it takes.
   */
  public setStatus(text: string, kind: SiteDataStatusKind): void {
    this.#status.textContent = text;
    this.#status.setAttribute(STATUS_ATTRIBUTE, kind ?? '');
  }

  #setClearLabel(label: string): void {
    this.#clear.setAttribute('aria-label', label);
    this.#clear.setAttribute('title', label);
    this.#clearName.textContent = label;
  }
}
