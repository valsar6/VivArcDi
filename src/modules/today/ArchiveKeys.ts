import { ForwardedKeys } from '../../core/browser/ForwardedKeys.js';
import type { ForwardedKeysContext } from '../../core/browser/ForwardedKeys.js';
import { ShortcutKeys } from '../../core/dom/ShortcutKeys.js';
import { parseArchiveMessage } from './ArchiveMessage.js';

const KEYS_PATH = 'page/archive-keys.js';
const KEYS_GLOBAL = 'VivArcDiArchiveKeys';
const OPEN_LETTER = 'a';
const CLEAR_LETTER = 'k';

export type ArchiveKeysContext = ForwardedKeysContext;

export interface ArchiveActions {
  /** Opens or closes the archive panel. */
  open: () => void;
  /** Archives the Today tabs of the workspace. */
  clear: () => void;
}

export class ArchiveKeys {
  #context: ArchiveKeysContext;
  #actions: ArchiveActions;
  #token = crypto.randomUUID();
  #forwarded: ForwardedKeys | null = null;
  #onKey = (event: Event): void => this.#handleKey(event as KeyboardEvent);

  /**
   * Catches Cmd/Ctrl+Shift+A and Cmd/Ctrl+Shift+K in the interface, in the capture phase, and in every tab's page
   * through an injected script that forwards it with a token.
   *
   * @param context The context of the today-archive module.
   * @param actions What each shortcut does.
   */
  constructor(context: ArchiveKeysContext, actions: ArchiveActions) {
    this.#context = context;
    this.#actions = actions;
  }

  /**
   * Starts catching the shortcut. Without page scripts it still works while the interface has
   * the focus.
   */
  public async start(): Promise<void> {
    this.#context.document.addEventListener('keydown', this.#onKey, true);
    try {
      await this.#startPageScript();
    } catch (error) {
      this.#context.logger.warn('Cmd/Ctrl+Shift+A and Cmd/Ctrl+Shift+K work only while the interface has the focus', error);
    }
  }

  /**
   * Stops catching and removes the page script.
   */
  public stop(): void {
    this.#context.document.removeEventListener('keydown', this.#onKey, true);
    this.#forwarded?.stop();
    this.#forwarded = null;
  }

  #startPageScript(): Promise<void> {
    this.#forwarded = new ForwardedKeys(this.#context, {
      path: KEYS_PATH,
      globalName: KEYS_GLOBAL,
      argument: this.#token,
      purpose: 'archive shortcuts',
      onMessage: (value): void => this.#receive(value),
    });
    return this.#forwarded.start();
  }

  #handleKey(event: KeyboardEvent): void {
    if (event.defaultPrevented) {
      return;
    }
    const action = ShortcutKeys.isCommandShift(event, OPEN_LETTER) ? this.#actions.open : ShortcutKeys.isCommandShift(event, CLEAR_LETTER) ? this.#actions.clear : null;
    if (action !== null) {
      event.preventDefault();
      event.stopImmediatePropagation();
      action();
    }
  }

  #receive(value: unknown): void {
    const message = parseArchiveMessage(value);
    if (message?.token === this.#token) {
      this.#actions[message.action]();
    }
  }
}
