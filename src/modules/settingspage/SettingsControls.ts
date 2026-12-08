import type { Logger } from '../../core/support/Logger.js';
import type { SettingsOpener } from './SettingsOpener.js';
import { CARET_MARK, NEUTRAL_MARK } from './SettingsButtonIcons.js';
import type { WavesService } from './WavesBridge.js';
import { WAVES_SERVICE_KEY } from './WavesBridge.js';
import { WavePicker } from './WavePicker.js';

export const SETTINGS_BUTTON_ATTRIBUTE = 'data-vivarcdi-settings-button';
export const SETTINGS_OPEN_ATTRIBUTE = 'data-vivarcdi-settings-open';
export const SETTINGS_CARET_ATTRIBUTE = 'data-vivarcdi-settings-caret';
export const SETTINGS_ICON_ATTRIBUTE = 'data-vivarcdi-settings-icon';
export const SETTINGS_REASON_ATTRIBUTE = 'data-vivarcdi-settings-reason';
export const WAVE_ICON_ATTRIBUTE = 'data-vivarcdi-wave-icon';
export const WAVES_STATE_ATTRIBUTE = 'data-vivarcdi-waves';
export const NEUTRAL_WAVE = 'neutral';
export const WAVES_UNAVAILABLE_TEXT = 'Toolbar waves are unavailable.';
export const WAVES_REASON_ID = 'vivarcdi-settings-waves-reason';
export const LIBRARY_WAVES_REASON_ID = 'vivarcdi-settings-waves-reason-library';
export const SETTINGS_LABEL = 'VivArcDi Settings';

const CARET_LABEL = 'Choose a toolbar wave';
const UNAVAILABLE = 'unavailable';

/** What the settings controls need from the module and the window. */
export interface SettingsControlsDependencies {
  readonly document: Document;
  readonly opener: Pick<SettingsOpener, 'open'>;
  readonly logger: Logger;
  readonly waves?: () => WavesService | undefined;
  readonly popoverHost?: () => HTMLElement;
}

/** What a rendering of the controls shows around the common element. */
export interface SettingsControlsLook {
  readonly reasonId: string;
  readonly text?: string;
  readonly beforeOpen?: () => void;
}

export class SettingsControls {
  #deps: SettingsControlsDependencies;
  #look: SettingsControlsLook;
  #service: WavesService | undefined;
  #icon: HTMLElement | null = null;
  #picker: WavePicker | null = null;
  #unfollow: (() => void) | null = null;

  /**
   * The element of VivArcDi Settings: a button that opens the page and, while the waves service is
   * published, a caret that opens the wave picker. The panel bar and Library draw the same element
   * with their own reason and optional text.
   *
   * @param dependencies The opener, the logger and the waves service.
   * @param look What this rendering adds around the common element.
   */
  constructor(dependencies: SettingsControlsDependencies, look: SettingsControlsLook) {
    this.#deps = dependencies;
    this.#look = look;
  }

  /**
   * Draws the element and follows the waves service for the icon and the caret.
   *
   * @returns The element that holds the buttons and, without the service, the hidden reason.
   */
  public build(): HTMLElement {
    this.#service = this.#readService();
    const container = this.#deps.document.createElement('div');
    container.setAttribute(SETTINGS_BUTTON_ATTRIBUTE, '');
    const button = this.#openButton();
    container.append(button);
    if (this.#service === undefined) {
      this.#markUnavailable(container, button);
    } else {
      this.#addPicker(container, button);
    }
    this.#showWave(this.#service?.current() ?? null);
    this.#unfollow = this.#service?.onChange((current) => this.#showWave(current)) ?? null;
    return container;
  }

  /**
   * @param target A node that took a pointer or a key.
   * @returns Whether it belongs to the wave picker.
   */
  public contains(target: EventTarget | null): boolean {
    return this.#picker?.contains(target) ?? false;
  }

  /**
   * Stops following the waves service and closes the wave picker.
   */
  public stop(): void {
    this.#unfollow?.();
    this.#unfollow = null;
    this.#picker?.stop();
    this.#picker = null;
    this.#icon = null;
    this.#service = undefined;
  }

  #readService(): WavesService | undefined {
    const read = this.#deps.waves;
    return read === undefined ? (Reflect.get(globalThis, WAVES_SERVICE_KEY) as WavesService | undefined) : read();
  }

  #openButton(): HTMLElement {
    const button = this.#deps.document.createElement('button');
    button.setAttribute('type', 'button');
    button.setAttribute(SETTINGS_OPEN_ATTRIBUTE, '');
    button.setAttribute('aria-label', SETTINGS_LABEL);
    button.setAttribute('title', SETTINGS_LABEL);
    button.addEventListener('click', () => this.#open());
    button.addEventListener('keydown', (keydown: KeyboardEvent): void => this.#onKey(keydown));
    const icon = this.#deps.document.createElement('span');
    icon.setAttribute(SETTINGS_ICON_ATTRIBUTE, '');
    icon.setAttribute(WAVE_ICON_ATTRIBUTE, NEUTRAL_WAVE);
    icon.innerHTML = NEUTRAL_MARK;
    button.append(icon);
    if (this.#look.text !== undefined) {
      button.append(this.#text());
    }
    this.#icon = icon;
    return button;
  }

  #text(): HTMLElement {
    const label = this.#deps.document.createElement('span');
    label.textContent = this.#look.text ?? '';
    return label;
  }

  #addPicker(container: HTMLElement, anchor: HTMLElement): void {
    const service = this.#service;
    const document = this.#deps.document;
    if (service === undefined) {
      return;
    }
    const caret = document.createElement('button');
    caret.setAttribute('type', 'button');
    caret.setAttribute('aria-label', CARET_LABEL);
    caret.setAttribute('title', CARET_LABEL);
    caret.setAttribute('aria-haspopup', 'dialog');
    caret.setAttribute('aria-expanded', 'false');
    caret.setAttribute(SETTINGS_CARET_ATTRIBUTE, '');
    caret.innerHTML = CARET_MARK;
    container.append(caret);
    this.#picker = new WavePicker({
      document,
      service,
      anchor,
      caret,
      host: this.#deps.popoverHost ?? ((): HTMLElement => document.body),
      openSettings: (): void => this.#open(),
      logger: this.#deps.logger,
    });
    caret.addEventListener('click', (): void => this.#picker?.toggle());
  }

  #markUnavailable(container: HTMLElement, anchor: HTMLElement): void {
    const document = this.#deps.document;
    container.setAttribute(WAVES_STATE_ATTRIBUTE, UNAVAILABLE);
    const reason = document.createElement('span');
    reason.setAttribute('id', this.#look.reasonId);
    reason.setAttribute(SETTINGS_REASON_ATTRIBUTE, '');
    reason.textContent = WAVES_UNAVAILABLE_TEXT;
    container.append(reason);
    anchor.setAttribute('aria-describedby', this.#look.reasonId);
  }

  #showWave(current: string | null): void {
    const wave = this.#service?.waves.find((candidate) => candidate.id === current);
    const icon = this.#icon;
    if (icon !== null) {
      icon.innerHTML = wave?.icon ?? NEUTRAL_MARK;
      icon.setAttribute(WAVE_ICON_ATTRIBUTE, wave?.id ?? NEUTRAL_WAVE);
    }
    this.#picker?.setCurrent(current);
  }

  #onKey(keydown: KeyboardEvent): void {
    if (keydown.key !== 'Enter' && keydown.key !== ' ') {
      return;
    }
    keydown.preventDefault();
    this.#open();
  }

  #open(): void {
    this.#look.beforeOpen?.();
    void this.#deps.opener.open();
  }
}
