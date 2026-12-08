import type { ElementGestures } from '../../shared/spaces/ElementGestures.js';

export interface PlusButtonDependencies {
  readonly document: Document;
  /** Selector of Vivaldi's `NewTab` button in the tab bar. */
  readonly selector: string;
  /** What a plain activation does, with the button as the anchor. */
  readonly activate: (button: HTMLElement) => void;
  /** How to press the button again when a row of the menu asks for it. */
  readonly gestures: Pick<ElementGestures, 'click'>;
}

const PRESS_EVENTS = ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'] as const;
const KEY_EVENTS = ['keydown', 'keyup'] as const;
const ACTIVATION_KEYS = new Set(['Enter', ' ']);
const PRIMARY_BUTTON = 0;

export class PlusButton {
  #deps: PlusButtonDependencies;
  #last: HTMLElement | null = null;
  #passing = false;

  /**
   * Takes over the activation of Vivaldi's `NewTab` button in the tab bar, so that a plain click,
   * Enter or Space opens the "+" menu instead of a tab. A modified or non-primary click goes on to
   * Vivaldi untouched.
   *
   * @param dependencies The document, Vivaldi's button, what an activation does and how to press it
   *   again.
   */
  constructor(dependencies: PlusButtonDependencies) {
    this.#deps = dependencies;
  }

  /**
   * Starts listening, in the capture phase.
   */
  public start(): void {
    PRESS_EVENTS.forEach((type) => this.#deps.document.addEventListener(type, this.#onPress, true));
    KEY_EVENTS.forEach((type) => this.#deps.document.addEventListener(type, this.#onKey, true));
  }

  /**
   * Stops listening and forgets the last button.
   */
  public stop(): void {
    PRESS_EVENTS.forEach((type) => this.#deps.document.removeEventListener(type, this.#onPress, true));
    KEY_EVENTS.forEach((type) => this.#deps.document.removeEventListener(type, this.#onKey, true));
    this.#last = null;
  }

  /**
   * Presses the last activated button while the listeners let the events pass, so that Vivaldi
   * opens its tab as it would without VivArcDi.
   *
   * @returns Whether the button was still there to press.
   */
  public passThrough(): boolean {
    const button = this.#last;
    if (button === null || !button.isConnected) {
      return false;
    }
    this.#passing = true;
    try {
      this.#deps.gestures.click(button);
    } finally {
      this.#passing = false;
    }
    return true;
  }

  readonly #onPress = (event: Event): void => {
    const press = event as MouseEvent;
    const button = this.#passing ? null : this.#buttonOf(event.target);
    if (button === null || press.button !== PRIMARY_BUTTON || isModified(press)) {
      return;
    }
    take(event);
    if (event.type === 'click') {
      this.#taken(button);
    }
  };

  readonly #onKey = (event: Event): void => {
    const key = event as KeyboardEvent;
    const button = this.#passing ? null : this.#buttonOf(event.target);
    if (button === null || !ACTIVATION_KEYS.has(key.key) || isModified(key)) {
      return;
    }
    take(event);
    if (event.type === 'keydown') {
      this.#taken(button);
    }
  };

  #buttonOf(target: EventTarget | null): HTMLElement | null {
    return (target as Element | null)?.closest?.(this.#deps.selector) ?? null;
  }

  #taken(button: HTMLElement): void {
    this.#last = button;
    this.#deps.activate(button);
  }
}

const isModified = (event: MouseEvent | KeyboardEvent): boolean => event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;

const take = (event: Event): void => {
  event.preventDefault();
  event.stopPropagation();
};
