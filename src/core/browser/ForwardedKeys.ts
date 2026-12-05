import type { ModuleContext } from '../boot/Module.js';
import { PageScriptInjector } from './PageScriptInjector.js';

export type ForwardedKeysContext = Pick<ModuleContext, 'document' | 'selectors' | 'runtime' | 'payload' | 'logger'>;

export interface ForwardedKeysScript {
  /** Payload path of the bundle, such as `page/archive-keys.js`. */
  readonly path: string;
  /** Global that the bundle defines, with `install` and `uninstall`. */
  readonly globalName: string;
  /** Passed to `install` as JSON. */
  readonly argument: unknown;
  /** What the script does, for the logs. */
  readonly purpose: string;
  /** Receives runtime messages and console lines, from any sender. */
  readonly onMessage: (value: unknown) => void;
}

export class ForwardedKeys {
  #context: ForwardedKeysContext;
  #script: ForwardedKeysScript;
  #injector: PageScriptInjector | null = null;
  #unsubscribe: (() => void) | null = null;
  #stopped = false;

  /**
   * Keeps a page script in the pages of tabs that forwards key presses to the interface, and listens
   * to what it sends.
   *
   * @param context What the owning module may use.
   * @param script The bundle, its argument and who receives its messages.
   */
  constructor(context: ForwardedKeysContext, script: ForwardedKeysScript) {
    this.#context = context;
    this.#script = script;
  }

  /**
   * Loads the bundle and injects it. Does nothing more when `stop` ran while the bundle was loading.
   *
   * @returns Resolves once the script is being injected; rejects when it cannot be set up.
   */
  public async start(): Promise<void> {
    const bundle = await this.#context.payload.text(this.#script.path);
    if (!this.#stopped) {
      this.#attach(bundle);
    }
  }

  /**
   * Stops listening and removes the script from the pages.
   */
  public stop(): void {
    this.#stopped = true;
    this.#unsubscribe?.();
    this.#unsubscribe = null;
    this.#injector?.detach();
    this.#injector = null;
  }

  #attach(bundle: string): void {
    const { document, selectors, runtime, logger } = this.#context;
    const { globalName, argument, purpose, onMessage } = this.#script;
    const install = `${bundle}\n${globalName}.install(${JSON.stringify(argument)});`;
    this.#injector = new PageScriptInjector({
      container: document.querySelector(selectors.get('webviewContainer')) ?? document.body,
      webviewSelector: selectors.get('tabWebview'),
      scriptFor: (): Promise<string> => Promise.resolve(install),
      uninstallScript: `globalThis.${globalName}?.uninstall();`,
      purpose,
      onConsoleMessage: (message): void => onMessage(message),
      errors: runtime,
      logger,
    });
    if (runtime.messagesAvailable) {
      this.#unsubscribe = runtime.onMessage((message) => onMessage(message));
    }
    this.#injector.attach();
  }
}
