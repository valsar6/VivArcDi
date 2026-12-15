import { systemTimers } from '../../../core/support/Timers.js';
import type { Timers } from '../../../core/support/Timers.js';

export const IGNORE_FOCUS_MS = 300;

export interface AddressEditTriggerDependencies {
  document: Document;
  field: () => HTMLElement | null;
  isOpen: () => boolean;
  open: (anchor: HTMLElement) => void;
  ignore: () => string | null;
  timers?: Timers;
}

/**
 * Notices that the resting address pill was activated and asks the address edit window to open over it.
 *
 * A trusted press on the field is the activation; the `focusin` of Vivaldi's focus shortcut is the fallback
 * only, and a press on a control inside the field is left to that control for `IGNORE_FOCUS_MS`. The focus of
 * such a control never opens the window.
 */
export class AddressEditTrigger {
  #timers: Timers;
  #ignored = false;
  #handle: unknown = null;
  #started = false;

  /**
   * @param dependencies The document, the field, the window state, how to open it, the controls to ignore and
   * the timers that clear an ignored press.
   */
  constructor(private readonly dependencies: AddressEditTriggerDependencies) {
    this.#timers = dependencies.timers ?? systemTimers;
  }

  /**
   * Listens on the document for the activation press and for the focus shortcut.
   */
  public start(): void {
    if (this.#started) {
      return;
    }
    this.#started = true;
    this.dependencies.document.addEventListener('pointerdown', this.#onPress, true);
    this.dependencies.document.addEventListener('click', this.#onPress, true);
    this.dependencies.document.addEventListener('focusin', this.#onFocus);
  }

  /**
   * Removes both listeners and drops an ignored press still waiting.
   */
  public stop(): void {
    if (!this.#started) {
      return;
    }
    this.#started = false;
    this.dependencies.document.removeEventListener('pointerdown', this.#onPress, true);
    this.dependencies.document.removeEventListener('click', this.#onPress, true);
    this.dependencies.document.removeEventListener('focusin', this.#onFocus);
    this.#clearMark();
  }

  readonly #onPress = (event: Event): void => {
    if (!event.isTrusted) {
      return;
    }
    const field = this.dependencies.field();
    if (field === null || !this.#inside(field, event.target)) {
      return;
    }
    if (this.#isIgnored(event.target)) {
      this.#markIgnored();
      return;
    }
    this.#clearMark();
    this.dependencies.open(field);
  };

  readonly #onFocus = (event: Event): void => {
    if (this.dependencies.isOpen()) {
      return;
    }
    const field = this.dependencies.field();
    if (field === null || !this.#inside(field, event.target)) {
      return;
    }
    if (this.#ignored || this.#isIgnored(event.target)) {
      return;
    }
    this.#clearMark();
    this.dependencies.open(field);
  };

  #inside(field: HTMLElement, target: EventTarget | null): boolean {
    return target !== null && field.contains(target as Node);
  }

  #isIgnored(target: EventTarget | null): boolean {
    const selector = this.dependencies.ignore();
    if (selector === null || target === null) {
      return false;
    }
    const element = target as Element;
    return typeof element.closest === 'function' && element.closest(selector) !== null;
  }

  #markIgnored(): void {
    this.#cancel();
    this.#ignored = true;
    this.#handle = this.#timers.set(() => {
      this.#clearMark();
    }, IGNORE_FOCUS_MS);
  }

  #clearMark(): void {
    this.#cancel();
    this.#ignored = false;
  }

  #cancel(): void {
    if (this.#handle !== null) {
      this.#timers.clear(this.#handle);
      this.#handle = null;
    }
  }
}
