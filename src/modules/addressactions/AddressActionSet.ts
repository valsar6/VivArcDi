import type { ModuleContext } from '../../core/boot/Module.js';
import type { ToolbarExtension } from '../../core/browser/BrowserExtensions.js';
import type { Toast } from '../../core/dom/Toast.js';
import { UrlCopier } from '../../shared/clipboard/UrlCopier.js';
import type { AddressAction } from './AddressAction.js';
import { GROUP_ATTRIBUTE } from './AddressActionBar.js';
import type { AddressActionsOptions } from './AddressActionsOptions.js';
import { CopyLinkAction } from './CopyLinkAction.js';
import { ExtensionChoice } from './ExtensionChoice.js';
import { ExtensionShortcutAction, extensionButtonMissing } from './ExtensionShortcutAction.js';
import { SiteControlsAction } from './SiteControlsAction.js';
import { ADDRESS_EDIT_INFO_ATTRIBUTE } from './popups/AddressEditInfoButton.js';
import { AddressEditPopupWindow } from './popups/AddressEditPopupWindow.js';
import { AddressEditTrigger } from './popups/AddressEditTrigger.js';
import { ExtensionSettingsPopupWindow } from './popups/ExtensionSettingsPopupWindow.js';
import type { PopupWindows } from './popups/PopupWindows.js';
import { SiteSettingsPopupWindow } from './popups/SiteSettingsPopupWindow.js';

export const SITE_INFO_MISSING = 'the site info button was not found: the site controls button is off';

export const EXTENSION_API_MISSING = 'the extension API is missing: the extension shortcut is off';

export class AddressActionSet {
  #copyLink: AddressAction | null;
  #siteControls: AddressAction | null = null;
  #find: () => HTMLElement | null;
  #context: ModuleContext<AddressActionsOptions>;
  #extension: AddressAction | null = null;
  #private: boolean | null = null;
  #warned = '';
  #siteWindow: SiteSettingsPopupWindow | null = null;
  #extensionWindow: ExtensionSettingsPopupWindow | null = null;
  #addressWindow: AddressEditPopupWindow | null = null;
  #trigger: AddressEditTrigger | null = null;
  #extensionId = '';

  /**
   * The actions that the options turn on and that can work now: site controls only while Vivaldi
   * draws its native button.
   *
   * @param context What the module may use.
   * @param toast Confirms a copy.
   * @param windows Lets one popup window be open at a time.
   * @param root Where Vivaldi shows its popups.
   */
  constructor(context: ModuleContext<AddressActionsOptions>, toast: Toast, windows: PopupWindows, root: Element) {
    const { document, selectors, tabs, logger, options } = context;
    this.#context = context;
    this.#find = (): HTMLElement | null => document.querySelector<HTMLElement>(selectors.get('siteInfoButton'));
    const clipboard = document.defaultView?.navigator.clipboard;
    this.#copyLink = options.copyLink ? new CopyLinkAction(UrlCopier.for(tabs, document, clipboard), toast, logger) : null;
    this.#buildPopups(windows, root);
    this.#warnMissingSite();
  }

  /**
   * Starts the activation trigger of the address edit panel; the popup windows need no start.
   */
  public start(): void {
    this.#trigger?.start();
  }

  /**
   * Closes the popup windows, at the stop of the module.
   */
  public stop(): void {
    this.#trigger?.stop();
    this.#addressWindow?.stop();
    this.#siteWindow?.stop();
    this.#extensionWindow?.stop();
  }

  /**
   * Asks again which extension the shortcut shows: the list and the toolbar can change. Draws
   * nothing in a private window, without the extension API, without a usable extension or without
   * its native toolbar button, and warns once for each reason that is worth a warning.
   *
   * @returns Resolves when the shortcut is up to date; never rejects.
   */
  public async refresh(): Promise<void> {
    this.#extension = await this.#buildExtension();
  }

  /**
   * @returns The actions to draw now, in order.
   */
  public current(): AddressAction[] {
    const site = this.#find() === null ? null : this.#siteControls;
    return [this.#extension, this.#copyLink, site].filter((action) => action !== null);
  }

  #buildPopups(windows: PopupWindows, root: Element): void {
    const { options } = this.#context;
    this.#siteWindow = options.siteControls ? this.#buildSiteWindow(windows, root) : null;
    this.#siteControls = this.#siteWindow === null ? null : new SiteControlsAction(this.#find, this.#siteWindow);
    this.#extensionWindow = options.extensionShortcut ? this.#buildExtensionWindow(windows, root) : null;
    this.#addressWindow = options.addressEdit ? this.#buildAddressWindow(windows, root) : null;
    this.#trigger = this.#addressWindow === null ? null : this.#buildTrigger(this.#addressWindow);
  }

  #warnMissingSite(): void {
    if (this.#siteControls !== null && this.#find() === null) {
      this.#context.logger.warn(SITE_INFO_MISSING);
    }
  }

  #buildSiteWindow(windows: PopupWindows, root: Element): SiteSettingsPopupWindow {
    const { document, selectors, logger } = this.#context;
    return new SiteSettingsPopupWindow(
      { document, root, windows, logger, side: this.#side },
      { button: this.#find, popups: () => Array.from(root.querySelectorAll<HTMLElement>(selectors.get('siteInfoPopup'))) },
    );
  }

  #buildAddressWindow(windows: PopupWindows, root: Element): AddressEditPopupWindow {
    const { document, selectors, logger } = this.#context;
    return new AddressEditPopupWindow(
      { document, root, windows, logger, side: this.#side },
      {
        field: (): HTMLElement | null => this.#field(),
        input: (): HTMLInputElement | null => document.querySelector<HTMLInputElement>(selectors.get('tabAddressInput')),
        toolbar: (field: HTMLElement): HTMLElement | null => field.closest<HTMLElement>(selectors.get('addressToolbar')),
        page: (): HTMLElement | null => this.#visiblePage(),
        site: this.#siteWindow,
        dropdown: selectors.get('omniDropdown'),
      },
    );
  }

  #buildTrigger(window: AddressEditPopupWindow): AddressEditTrigger {
    const { document, selectors } = this.#context;
    return new AddressEditTrigger({
      document,
      field: (): HTMLElement | null => this.#field(),
      isOpen: (): boolean => window.isOpen(),
      open: (anchor: HTMLElement): void => window.open(anchor),
      ignore: (): string =>
        `${selectors.get('addressNativeControls')}, [${GROUP_ATTRIBUTE}], [${ADDRESS_EDIT_INFO_ATTRIBUTE}]`,
    });
  }

  #field(): HTMLElement | null {
    const { document, selectors } = this.#context;
    return document.querySelector<HTMLElement>(selectors.get('tabAddressField'));
  }

  #visiblePage(): HTMLElement | null {
    const { document, selectors } = this.#context;
    return (
      Array.from(document.querySelectorAll<HTMLElement>(selectors.get('tabWebview')))
        .find((view) => view.getBoundingClientRect().width > 0) ?? null
    );
  }

  #buildExtensionWindow(windows: PopupWindows, root: Element): ExtensionSettingsPopupWindow {
    const { document, selectors, logger, notices } = this.#context;
    return new ExtensionSettingsPopupWindow(
      { document, root, windows, logger, notices, side: this.#side },
      {
        button: () => this.#nativeButton(this.#extensionId),
        popup: () => root.querySelector<HTMLElement>(selectors.get('extensionPopup')),
        tabStrip: () => document.querySelector<HTMLElement>(selectors.get('tabStrip')),
      },
    );
  }

  readonly #side = (): 'start' | 'end' =>
    this.#context.document.querySelector(this.#context.selectors.get('sidebarEnd')) === null ? 'start' : 'end';

  async #buildExtension(): Promise<AddressAction | null> {
    const { options, extensions, logger } = this.#context;
    if (!options.extensionShortcut) {
      return null;
    }
    try {
      if (await this.#inPrivateWindow()) {
        return null;
      }
      if (!extensions.available()) {
        this.#warnOnce(EXTENSION_API_MISSING);
        return null;
      }
      const chosen = ExtensionChoice.pick(await extensions.toolbarExtensions(), options.extensionId);
      if (chosen === null) {
        return null;
      }
      if (this.#nativeButton(chosen.id) === null) {
        this.#warnOnce(extensionButtonMissing(chosen.id));
        return null;
      }
      this.#warned = '';
      this.#extensionId = chosen.id;
      return this.#extensionAction(chosen);
    } catch (error) {
      logger.error('Could not read the extensions of the toolbar', error);
      return null;
    }
  }

  #extensionAction(chosen: ToolbarExtension): AddressAction | null {
    const { extensions, logger } = this.#context;
    if (this.#extensionWindow === null) {
      return null;
    }
    return new ExtensionShortcutAction(
      chosen,
      extensions,
      (id) => this.#nativeButton(id),
      () => this.#windowId(),
      logger,
      this.#extensionWindow,
    );
  }

  async #inPrivateWindow(): Promise<boolean> {
    const { windows } = this.#context;
    if (this.#private === null) {
      this.#private = !windows.available || (await windows.current()).incognito !== false;
    }
    return this.#private;
  }

  async #windowId(): Promise<number> {
    const { id } = await this.#context.windows.current();
    if (id === undefined) {
      throw new Error('The current window has no id');
    }
    return id;
  }

  #nativeButton(id: string): HTMLElement | null {
    const { document, selectors } = this.#context;
    const buttons = Array.from(document.querySelectorAll<HTMLElement>(selectors.get('extensionButtons')));
    return buttons.find((button) => button.dataset['name'] === id) ?? null;
  }

  #warnOnce(message: string): void {
    if (this.#warned !== message) {
      this.#warned = message;
      this.#context.logger.warn(message);
    }
  }
}
