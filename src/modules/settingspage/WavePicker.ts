import type { Logger } from '../../core/support/Logger.js';
import type { WavesService } from './WavesBridge.js';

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
  #anchor: HTMLElement;
  #open = false;

  /**
   * Opens the list of the four waves under the settings button. The body arrives with the popover
   * itself; this class owns the popover's rows, confirmation, keyboard and placement.
   *
   * @param dependencies The service, the button that anchors the popover and the window around it.
   */
  constructor({ anchor }: WavePickerDependencies) {
    this.#anchor = anchor;
  }

  /** Opens the popover under the button. */
  public open(): void {
    this.#open = true;
  }

  /** Opens the popover, or closes it when it is open. */
  public toggle(): void {
    if (this.#open) {
      this.close();
    } else {
      this.open();
    }
  }

  /**
   * Closes the popover.
   *
   * @param restoreFocus Whether focus goes back to the button.
   */
  public close(restoreFocus = true): void {
    this.#open = false;
    if (restoreFocus) {
      this.#anchor.focus();
    }
  }

  /**
   * @param _current The id of the current wave, or null when none is current.
   */
  public setCurrent(_current: string | null): void {}

  /** @returns Whether the popover is open. */
  public get isOpen(): boolean {
    return this.#open;
  }

  /** Closes the popover without moving focus. */
  public stop(): void {
    this.close(false);
  }
}
