import { PageScriptInjector } from "./PageScriptInjector.js";
class ForwardedKeys {
  #context;
  #script;
  #injector = null;
  #unsubscribe = null;
  #stopped = false;
  /**
   * Keeps a page script in the pages of tabs that forwards key presses to the interface, and listens
   * to what it sends.
   *
   * @param context What the owning module may use.
   * @param script The bundle, its argument and who receives its messages.
   */
  constructor(context, script) {
    this.#context = context;
    this.#script = script;
  }
  /**
   * Loads the bundle and injects it. Does nothing more when `stop` ran while the bundle was loading.
   *
   * @returns Resolves once the script is being injected; rejects when it cannot be set up.
   */
  async start() {
    const bundle = await this.#context.payload.text(this.#script.path);
    if (!this.#stopped) {
      this.#attach(bundle);
    }
  }
  /**
   * Stops listening and removes the script from the pages.
   */
  stop() {
    this.#stopped = true;
    this.#unsubscribe?.();
    this.#unsubscribe = null;
    this.#injector?.detach();
    this.#injector = null;
  }
  #attach(bundle) {
    const { document, selectors, runtime, logger } = this.#context;
    const { globalName, argument, purpose, onMessage } = this.#script;
    const install = `${bundle}
${globalName}.install(${JSON.stringify(argument)});`;
    this.#injector = new PageScriptInjector({
      container: document.querySelector(selectors.get("webviewContainer")) ?? document.body,
      webviewSelector: selectors.get("tabWebview"),
      scriptFor: () => Promise.resolve(install),
      uninstallScript: `globalThis.${globalName}?.uninstall();`,
      purpose,
      onConsoleMessage: (message) => onMessage(message),
      errors: runtime,
      logger
    });
    if (runtime.messagesAvailable) {
      this.#unsubscribe = runtime.onMessage((message) => onMessage(message));
    }
    this.#injector.attach();
  }
}
export {
  ForwardedKeys
};
