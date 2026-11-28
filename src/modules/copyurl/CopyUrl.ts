import { Module } from '../../core/boot/Module.js';
import type { ModuleContext, PrivateWindowPolicy } from '../../core/boot/Module.js';
import { PageScriptInjector } from '../../core/browser/PageScriptInjector.js';
import { ShortcutKeys } from '../../core/dom/ShortcutKeys.js';
import { Toast } from '../../core/dom/Toast.js';
import { COPIED_TEXT, FAILED_TEXT } from '../../shared/clipboard/CopyTexts.js';
import { UrlCopier } from '../../shared/clipboard/UrlCopier.js';
import { parseCopyMessage } from './CopyMessage.js';
import { COPY_URL_OPTIONS } from './CopyUrlOptions.js';
import type { CopyUrlOptions } from './CopyUrlOptions.js';

export { COPIED_TEXT, FAILED_TEXT };

const KEYS_PATH = 'page/copy-keys.js';
const KEYS_GLOBAL = 'VivArcDiCopyKeys';
const SHORTCUT_LETTER = 'c';

export class CopyUrl extends Module<CopyUrlOptions> {
  public static override id = 'copy-url';
  public static override privateWindows: PrivateWindowPolicy = 'allowed';

  public static override options = COPY_URL_OPTIONS;

  #context: ModuleContext<CopyUrlOptions> | null = null;
  #token = '';
  #copier: UrlCopier | null = null;
  #toast: Toast | null = null;
  #injector: PageScriptInjector | null = null;
  #unsubscribe: Array<() => void> = [];
  #onKey = (event: Event): void => this.#handleKey(event as KeyboardEvent);

  /**
   * Copies the address of the active tab on Cmd/Ctrl+Shift+C, whether the focus is in the
   * interface or in the page, and confirms it with a toast at the bottom of the window.
   * Without `chrome.tabs` the module stays off.
   *
   * @param context What the module may use.
   */
  public override async start(context: ModuleContext<CopyUrlOptions>): Promise<void> {
    const { document, selectors, tabs, logger, options } = context;
    if (!tabs.available) {
      logger.warn('chrome.tabs is missing: copying the address is off');
      return;
    }
    this.#context = context;
    this.#token = crypto.randomUUID();
    this.#copier = UrlCopier.for(tabs, document, document.defaultView?.navigator.clipboard);
    this.#toast = new Toast({
      document,
      parent: document.querySelector(selectors.get('browser')) ?? document.body,
      durationMs: options.toastMs,
    });
    document.addEventListener('keydown', this.#onKey, true);
    await this.#startPageScript(context);
  }

  /**
   * Removes the toast, the page script and every listener.
   */
  public override stop(): void {
    this.#unsubscribe.forEach((unsubscribe) => unsubscribe());
    this.#unsubscribe = [];
    this.#context?.document.removeEventListener('keydown', this.#onKey, true);
    this.#injector?.detach();
    this.#toast?.remove();
    this.#injector = null;
    this.#toast = null;
    this.#copier = null;
    this.#context = null;
  }

  async #startPageScript({ document, selectors, runtime, payload, logger }: ModuleContext<CopyUrlOptions>): Promise<void> {
    const script = await payload.text(KEYS_PATH);
    this.#injector = new PageScriptInjector({
      container: document.querySelector(selectors.get('webviewContainer')) ?? document.body,
      webviewSelector: selectors.get('tabWebview'),
      scriptFor: (tabId): Promise<string> =>
        Promise.resolve(`${script}\n${KEYS_GLOBAL}.install(${JSON.stringify({ token: this.#token, tabId })});`),
      uninstallScript: `globalThis.${KEYS_GLOBAL}?.uninstall();`,
      purpose: 'copy address shortcuts',
      onConsoleMessage: (message): void => this.#receive(message),
      errors: runtime,
      logger,
    });
    if (runtime.messagesAvailable) {
      this.#unsubscribe.push(runtime.onMessage((message) => this.#receive(message)));
    }
    this.#injector.attach();
  }

  #handleKey(event: KeyboardEvent): void {
    if (!event.defaultPrevented && ShortcutKeys.isCommandShift(event, SHORTCUT_LETTER)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      this.#copy();
    }
  }

  #receive(value: unknown): void {
    if (parseCopyMessage(value)?.token === this.#token) {
      this.#copy();
    }
  }

  #copy(): void {
    const copier = this.#copier;
    if (copier === null) {
      return;
    }
    copier.copyActive().then(
      () => this.#toast?.show(COPIED_TEXT),
      (error: unknown) => {
        this.#context?.logger.error('Could not copy the address of the active tab', error);
        this.#toast?.show(FAILED_TEXT);
      },
    );
  }
}
