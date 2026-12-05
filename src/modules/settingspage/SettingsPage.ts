import { Module } from '../../core/boot/Module.js';
import type { ModuleContext, PrivateWindowPolicy } from '../../core/boot/Module.js';
import type { BrowserRuntime } from '../../core/browser/BrowserRuntime.js';
import { BridgeListener } from './BridgeListener.js';
import type { WindowRuntime } from './BridgeListener.js';
import { SettingsButton } from './SettingsButton.js';
import { SettingsKeys } from './SettingsKeys.js';
import { SettingsOpener } from './SettingsOpener.js';
import { DEFAULT_SHORTCUT, SETTINGS_PAGE_OPTIONS } from './SettingsPageOptions.js';
import type { SettingsPageOptions } from './SettingsPageOptions.js';
import { ShortcutPattern } from './ShortcutPattern.js';
import { WavesBridge } from './WavesBridge.js';
import { WindowPrefsBridge } from './WindowPrefsBridge.js';

export class SettingsPage extends Module<SettingsPageOptions> {
  public static override id = 'settings-page';
  public static override privateWindows: PrivateWindowPolicy = 'allowed';

  public static override options = SETTINGS_PAGE_OPTIONS;

  #keys: SettingsKeys | null = null;
  #button: SettingsButton | null = null;
  #listener: BridgeListener | null = null;
  #waves: WavesBridge | null = null;

  /**
   * Opens the VivArcDi Settings page in a tab on the `shortcut` option, pressed in the interface or in
   * a web page. A shortcut that is not a combination falls back to the default, with a warning. The
   * module stores nothing.
   *
   * @param context What the module may use.
   */
  public override start(context: ModuleContext<SettingsPageOptions>): void {
    const { document, selectors, tabs, notices, logger, options } = context;
    const opener = new SettingsOpener({ tabs, notices, logger, origin: document.location.origin });
    this.#keys = new SettingsKeys(context, { ...this.#shortcut(options.shortcut, context), open: (): void => void opener.open() });
    void this.#keys.start();
    if (options.button) {
      this.#button = new SettingsButton({ document, selectors, opener, logger });
      this.#button.start();
    }
    this.#startBridge(context);
  }

  /**
   * Stops listening for the shortcut and removes the panel bar button.
   */
  public override stop(): void {
    this.#keys?.stop();
    this.#keys = null;
    this.#button?.stop();
    this.#button = null;
    this.#waves?.stop();
    this.#waves = null;
    this.#listener?.detach();
    this.#listener = null;
  }

  #startBridge({ runtime, prefs, logger }: ModuleContext<SettingsPageOptions>): void {
    if (!runtime.messagesAvailable || !runtime.connectionsAvailable) {
      logger.warn('the settings page bridge is off: chrome.runtime messages and ports are not available');
      return;
    }
    const listener = new BridgeListener();
    this.#waves = new WavesBridge(listener);
    this.#waves.start();
    new WindowPrefsBridge(listener, prefs, runtime, logger).start();
    listener.attach(this.#windowRuntime(runtime));
    this.#listener = listener;
  }

  #windowRuntime(runtime: BrowserRuntime): WindowRuntime {
    const removers = new Map<unknown, () => void>();
    const event = <L>(add: (listener: L) => () => void): { addListener(l: L): void; removeListener(l: L): void } => ({
      addListener: (listener): void => void removers.set(listener, add(listener)),
      removeListener: (listener): void => {
        removers.get(listener)?.();
        removers.delete(listener);
      },
    });
    return {
      onMessage: event((listener) => runtime.onRequest(listener)),
      onConnect: event((listener) => runtime.onConnect(listener)),
    };
  }

  #shortcut(text: string, { logger }: ModuleContext<SettingsPageOptions>): { pattern: ShortcutPattern; shortcut: string } {
    const parsed = ShortcutPattern.parse(text);
    if (parsed !== null) {
      return { pattern: parsed, shortcut: text };
    }
    logger.warn(`option "shortcut" is "${text}", not a combination such as ${DEFAULT_SHORTCUT}: using ${DEFAULT_SHORTCUT}`);
    return { pattern: ShortcutPattern.parse(DEFAULT_SHORTCUT) as ShortcutPattern, shortcut: DEFAULT_SHORTCUT };
  }
}
