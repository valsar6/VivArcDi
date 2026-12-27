import type { Logger } from '../../core/support/Logger.js';
import type { WavesService } from './WavesBridge.js';
import { CHECK_MARK } from './SettingsButtonIcons.js';
import { PreviewDrawing } from './bridge/PreviewDrawing.js';
import { CONFIRM_BUTTON, confirmTextOf } from './bridge/WavesProtocol.js';
import type { WaveInfo } from './bridge/WavesProtocol.js';

export const WAVE_POPOVER_ATTRIBUTE = 'data-vivarcdi-wave-popover';
export const WAVE_ROW_ATTRIBUTE = 'data-vivarcdi-wave-row';
export const WAVE_ROW_ICON_ATTRIBUTE = 'data-vivarcdi-wave-row-icon';
export const WAVE_NAME_ATTRIBUTE = 'data-vivarcdi-wave-name';
export const WAVE_PREVIEW_ATTRIBUTE = 'data-vivarcdi-wave-preview';
export const WAVE_CHECK_ATTRIBUTE = 'data-vivarcdi-wave-check';
export const WAVE_STATUS_ATTRIBUTE = 'data-vivarcdi-wave-status';
export const WAVE_CONFIRM_ATTRIBUTE = 'data-vivarcdi-wave-confirm';
export const WAVE_OPEN_SETTINGS_ATTRIBUTE = 'data-vivarcdi-wave-open-settings';

const TOOLBAR_WAVES = 'Toolbar waves';
const OPEN_SETTINGS_TEXT = 'Open VivArcDi Settings…';
const WAVE_WARNING = 'the wave could not be chosen';
const GAP = 8;

/** What the wave popover needs from the button and the window. */
export interface WavePickerDependencies {
  readonly document: Document;
  readonly service: WavesService;
  readonly anchor: HTMLElement;
  readonly caret: HTMLElement;
  readonly host: () => HTMLElement;
  readonly openSettings: () => void;
  readonly logger: Logger;
}

export class WavePicker {
  #deps: WavePickerDependencies;
  #drawing = new PreviewDrawing();
  #popover: HTMLElement | null = null;
  #status: HTMLElement | null = null;
  #rows: HTMLElement[] = [];
  #current: string | null;
  #focused = 0;

  readonly #onKey = (keydown: KeyboardEvent): void => {
    if (keydown.key === 'Escape') {
      keydown.preventDefault();
      this.close();
    } else if (keydown.key === 'ArrowDown' || keydown.key === 'ArrowUp') {
      keydown.preventDefault();
      this.#move(keydown.key === 'ArrowDown' ? 1 : -1);
    }
  };

  readonly #onPointer = (pointer: PointerEvent): void => {
    if (!this.contains(pointer.target)) {
      this.close();
    }
  };

  /**
   * The list of the four waves under the settings button, with the confirmation, the keyboard and
   * the placement. The button creates one and tells it the current wave.
   *
   * @param dependencies The service, the button that anchors the popover and the window around it.
   */
  constructor(dependencies: WavePickerDependencies) {
    this.#deps = dependencies;
    this.#current = dependencies.service.current();
  }

  /** Opens the popover beside the button and focuses the current row, else the first. */
  public open(): void {
    if (this.#popover !== null) return;
    const popover = this.#build();
    this.#popover = popover;
    this.#deps.host().append(popover);
    this.#place(popover);
    this.#deps.caret.setAttribute('aria-expanded', 'true');
    this.#deps.document.addEventListener('keydown', this.#onKey);
    this.#deps.document.addEventListener('pointerdown', this.#onPointer);
    const index = this.#rows.findIndex((row) => row.getAttribute(WAVE_ROW_ATTRIBUTE) === this.#current);
    this.#focusRow(index === -1 ? 0 : index);
  }

  /** Opens the popover, or closes it when it is open. */
  public toggle(): void {
    if (this.isOpen) this.close();
    else this.open();
  }

  /**
   * Closes the popover and takes away its listeners.
   *
   * @param restoreFocus Whether focus goes back to the button.
   */
  public close(restoreFocus = true): void {
    this.#deps.document.removeEventListener('keydown', this.#onKey);
    this.#deps.document.removeEventListener('pointerdown', this.#onPointer);
    this.#popover?.remove();
    this.#popover = null;
    this.#status = null;
    this.#rows = [];
    this.#deps.caret.setAttribute('aria-expanded', 'false');
    if (restoreFocus) this.#deps.anchor.focus();
  }

  /**
   * @param current The id of the current wave, or null when none is current.
   */
  public setCurrent(current: string | null): void {
    this.#current = current;
    this.#rows.forEach((row) => this.#mark(row, current));
  }

  /** @returns Whether the popover is open. */
  public get isOpen(): boolean { return this.#popover !== null; }

  /** Closes the popover without moving focus. */
  public stop(): void { this.close(false); }

  #build(): HTMLElement {
    const document = this.#deps.document;
    const popover = document.createElement('div');
    popover.setAttribute(WAVE_POPOVER_ATTRIBUTE, '');
    popover.setAttribute('role', 'dialog');
    popover.setAttribute('aria-label', TOOLBAR_WAVES);
    const group = document.createElement('div');
    group.setAttribute('role', 'radiogroup');
    group.setAttribute('aria-label', TOOLBAR_WAVES);
    this.#rows = this.#deps.service.waves.map((wave) => this.#row(wave));
    group.append(...this.#rows);
    this.#status = document.createElement('p');
    this.#status.setAttribute(WAVE_STATUS_ATTRIBUTE, '');
    const footer = document.createElement('button');
    footer.setAttribute('type', 'button');
    footer.setAttribute(WAVE_OPEN_SETTINGS_ATTRIBUTE, '');
    footer.textContent = OPEN_SETTINGS_TEXT;
    footer.addEventListener('click', (): void => {
      this.#deps.openSettings();
      this.close();
    });
    popover.append(group, this.#status, footer);
    this.#rows.forEach((row) => this.#mark(row, this.#current));
    return popover;
  }

  #row(wave: WaveInfo): HTMLElement {
    const element = this.#deps.document.createElement('button');
    element.setAttribute('type', 'button');
    element.setAttribute('role', 'radio');
    element.setAttribute(WAVE_ROW_ATTRIBUTE, wave.id);
    element.setAttribute('tabindex', '-1');
    const icon = this.#span(WAVE_ROW_ICON_ATTRIBUTE);
    icon.setAttribute('aria-hidden', 'true');
    icon.innerHTML = wave.icon;
    const preview = this.#span(WAVE_PREVIEW_ATTRIBUTE);
    this.#drawing.draw(preview, wave.preview);
    element.append(icon, this.#span(WAVE_NAME_ATTRIBUTE, wave.italianName), preview);
    element.addEventListener('click', (): void => void this.#choose(wave));
    return element;
  }

  #mark(row: HTMLElement, current: string | null): void {
    const active = row.getAttribute(WAVE_ROW_ATTRIBUTE) === current;
    row.setAttribute('aria-checked', String(active));
    row.setAttribute('tabindex', active ? '0' : '-1');
    Array.from(row.children).find((child) => child.hasAttribute(WAVE_CHECK_ATTRIBUTE))?.remove();
    if (!active) return;
    const check = this.#span(WAVE_CHECK_ATTRIBUTE);
    check.setAttribute('aria-hidden', 'true');
    check.innerHTML = CHECK_MARK;
    row.append(check);
  }

  #span(attribute: string, text = ''): HTMLElement {
    const span = this.#deps.document.createElement('span');
    span.setAttribute(attribute, '');
    span.textContent = text;
    return span;
  }

  async #choose(wave: WaveInfo): Promise<void> {
    if (wave.id === this.#current || !this.#deps.service.needsConfirmation(wave.id)) {
      await this.#apply(wave.id, false);
      return;
    }
    const button = this.#deps.document.createElement('button');
    button.setAttribute('type', 'button');
    button.setAttribute(WAVE_CONFIRM_ATTRIBUTE, '');
    button.textContent = CONFIRM_BUTTON;
    button.addEventListener('click', (click): void => {
      if (click.detail <= 1) void this.#apply(wave.id, true);
    });
    this.#say(confirmTextOf(wave), button);
  }

  async #apply(id: string, confirmed: boolean): Promise<void> {
    try {
      await this.#deps.service.choose(id, { confirmed });
      this.close();
    } catch (error: unknown) {
      this.#say(error instanceof Error && error.message.length > 0 ? error.message : String(error));
      this.#deps.logger.warn(WAVE_WARNING, error);
    }
  }

  /** Shows a message, with its button when it has one, and places the popover again since its height changes. */
  #say(text: string, ...buttons: HTMLElement[]): void {
    if (this.#status === null || this.#popover === null) return;
    this.#status.replaceChildren();
    this.#status.textContent = text;
    this.#status.append(...buttons);
    this.#place(this.#popover);
  }

  #move(step: number): void {
    const count = this.#rows.length;
    if (count > 0) this.#focusRow((this.#focused + step + count) % count);
  }

  #focusRow(index: number): void {
    const row = this.#rows[index];
    if (row === undefined) return;
    this.#focused = index;
    row.focus();
  }

  /**
   * @param target A node that took a pointer or a key.
   * @returns Whether it is the popover, its anchor or its caret.
   */
  public contains(target: EventTarget | null): boolean {
    for (let node = target as Node | null; node !== null; node = node.parentElement) {
      if (node === this.#popover || node === this.#deps.caret || node === this.#deps.anchor) return true;
    }
    return false;
  }

  #place(popover: HTMLElement): void {
    const button = this.#deps.anchor.getBoundingClientRect();
    const box = popover.getBoundingClientRect();
    const width = this.#deps.document.defaultView?.innerWidth ?? 0;
    const height = this.#deps.document.defaultView?.innerHeight ?? 0;
    const right = button.right + GAP;
    const left = right + box.width <= width - GAP ? right : button.left - box.width - GAP;
    popover.style.setProperty('left', `${Math.min(Math.max(left, GAP), Math.max(GAP, width - box.width - GAP))}px`);
    popover.style.setProperty('top', `${Math.min(Math.max(button.top + button.height / 2 - box.height / 2, GAP), Math.max(GAP, height - box.height - GAP))}px`);
  }
}
