import type { ModuleContext } from '../../core/boot/Module.js';
import type { Toast } from '../../core/dom/Toast.js';
import { UrlCopier } from '../../shared/clipboard/UrlCopier.js';
import type { AddressAction } from './AddressAction.js';
import { GROUP_ATTRIBUTE } from './AddressActionBar.js';
import type { AddressActionsOptions } from './AddressActionsOptions.js';
import { CopyLinkAction } from './CopyLinkAction.js';
import { ExtensionButtons } from './ExtensionButtons.js';
import { TranslatedTabs } from './panel/TranslatePageAction.js';
import { ADDRESS_EDIT_INFO_ATTRIBUTE } from './popups/AddressEditInfoButton.js';
import { AddressEditPopupWindow } from './popups/AddressEditPopupWindow.js';
import { AddressEditTrigger } from './popups/AddressEditTrigger.js';
import { POPUP_ATTRIBUTE } from './popups/PopupWindow.js';
import type { PopupWindowDependencies } from './popups/PopupWindow.js';
import { PopupWindows } from './popups/PopupWindows.js';
import type { SiteControlsPopupWindow } from './popups/SiteControlsPopupWindow.js';
import { SiteSettingsPopupWindow } from './popups/SiteSettingsPopupWindow.js';
import type { PopupCloser } from './NativePopupEscape.js';
import { NativePageButtons } from './NativePageButtons.js';
import { NavigationRow } from './NavigationRow.js';
import { SiteControlsAction } from './SiteControlsAction.js';
import { SiteControlsWindowBuilder } from './SiteControlsWindowBuilder.js';
import { TranslateAction } from './TranslateAction.js';
import type { WindowIdentity } from './WindowIdentity.js';

export const SITE_INFO_MISSING = 'the site info button was not found: the site controls button is off';

export interface AddressActionSetParts {
  /** What the module may use. */
  context: ModuleContext<AddressActionsOptions>;
  /** Confirms a copy. */
  toast: Toast;
  /** Where Vivaldi shows its popups. */
  root: Element;
  /** What this window is. */
  window: WindowIdentity;
  /** Called when the actions to draw may have changed. */
  changed: () => void;
}

export class AddressActionSet {
  #context: ModuleContext<AddressActionsOptions>;
  #copy: CopyLinkAction;
  #extensions: ExtensionButtons;
  #translated: TranslatedTabs;
  #popup: PopupWindowDependencies;
  #siteControls: AddressAction | null = null;
  #siteWindow: SiteSettingsPopupWindow | null = null;
  #controlsWindow: SiteControlsPopupWindow | null = null;
  #addressWindow: AddressEditPopupWindow | null = null;
  #trigger: AddressEditTrigger | null = null;
  #activeTab: chrome.tabs.Tab | undefined;

  /**
   * The actions that the options turn on and that can work now: site controls only while Vivaldi
   * draws its native button, and one button per pinned extension.
   *
   * @param parts What the actions are built from.
   */
  constructor({ context, toast, root, window, changed }: AddressActionSetParts) {
    const { document, tabs, logger, pageTools } = context;
    this.#context = context;
    const clipboard = document.defaultView?.navigator.clipboard;
    this.#copy = new CopyLinkAction(UrlCopier.for(tabs, document, clipboard), toast, logger);
    this.#popup = { document, root, windows: new PopupWindows(), logger, side: this.#side };
    this.#extensions = new ExtensionButtons({ context, popup: this.#popup, window, changed });
    this.#translated = new TranslatedTabs(pageTools, tabs, logger, changed);
    this.#buildPopups(window);
    this.#warnMissingSite();
  }

  /**
   * Starts the activation trigger of the address edit panel, and follows the pins and the translations.
   */
  public start(): void {
    this.#trigger?.start();
    this.#extensions.start();
    if (this.#controlsWindow !== null || this.#context.options.translate) {
      this.#translated.start();
    }
  }

  /**
   * Closes the popup windows and stops following, at the stop of the module.
   */
  public stop(): void {
    this.#trigger?.stop();
    this.#addressWindow?.stop();
    this.#siteWindow?.stop();
    this.#controlsWindow?.stop();
    this.#extensions.stop();
    this.#translated.stop();
  }

  /**
   * Reads the extensions of the field again.
   *
   * @returns Resolves when the buttons are up to date; never rejects.
   */
  public refresh(): Promise<void> {
    return this.#extensions.refresh();
  }

  /**
   * @param tab The active tab, read again when an action runs or is drawn.
   */
  public setActiveTab(tab: chrome.tabs.Tab | undefined): void {
    this.#activeTab = tab;
  }

  /**
   * @returns The actions to draw now, in order.
   */
  public current(): AddressAction[] {
    const copy = this.#context.options.copyLink ? this.#copy : null;
    const site = this.#find() === null ? null : this.#siteControls;
    return [this.#translate(), ...this.#extensions.actions(), copy, site].filter((action) => action !== null);
  }

  #translate(): TranslateAction | null {
    const { document, options, pageTools, logger } = this.#context;
    if (!options.translate || !pageTools.canTranslate() || NativePageButtons.find(document) === null) {
      return null;
    }
    return new TranslateAction({
      activeTab: (): chrome.tabs.Tab | undefined => this.#activeTab,
      pageTools,
      translated: this.#translated,
      translateButton: (): HTMLElement | null => NativePageButtons.find(document),
      closeAddress: (): void => {
        this.#addressWindow?.close();
      },
      logger,
    });
  }

  readonly #find = (): HTMLElement | null =>
    this.#context.document.querySelector<HTMLElement>(this.#context.selectors.get('siteInfoButton'));

  readonly #side = (): 'start' | 'end' =>
    this.#context.document.querySelector(this.#context.selectors.get('sidebarEnd')) === null ? 'start' : 'end';

  #buildPopups(window: WindowIdentity): void {
    const { options } = this.#context;
    if (options.siteControls) {
      this.#buildSiteControls(window);
    }
    this.#addressWindow = options.addressEdit ? this.#buildAddressWindow() : null;
    this.#trigger = this.#addressWindow === null ? null : this.#buildTrigger(this.#addressWindow);
  }

  #buildSiteControls(window: WindowIdentity): void {
    this.#siteWindow = this.#buildSiteWindow();
    this.#controlsWindow = SiteControlsWindowBuilder.build({
      context: this.#context,
      popup: this.#popup,
      window,
      extensions: this.#extensions,
      copyLink: this.#copy,
      translated: this.#translated,
    });
    this.#siteControls = new SiteControlsAction(this.#find, this.#controlsWindow);
  }

  #warnMissingSite(): void {
    if (this.#siteControls !== null && this.#find() === null) {
      this.#context.logger.warn(SITE_INFO_MISSING);
    }
  }

  /**
   * Gives the popup window that owns a native popup, if any.
   *
   * @param popup The native popup node.
   * @returns The site settings window when it holds this popup open, otherwise null.
   */
  public windowOwning(popup: HTMLElement): PopupCloser | null {
    const window = this.#siteWindow;
    if (window === null || !window.isOpen()) return null;
    return popup.getAttribute(POPUP_ATTRIBUTE) === 'site' ? window : null;
  }

  #buildSiteWindow(): SiteSettingsPopupWindow {
    const { selectors } = this.#context;
    const { root } = this.#popup;
    return new SiteSettingsPopupWindow(this.#popup, {
      button: this.#find,
      popups: () => Array.from(root.querySelectorAll<HTMLElement>(selectors.get('siteInfoPopup'))),
    });
  }

  #buildAddressWindow(): AddressEditPopupWindow {
    const { document, selectors } = this.#context;
    return new AddressEditPopupWindow(this.#popup, {
      field: (): HTMLElement | null => this.#field(),
      input: (): HTMLInputElement | null => document.querySelector<HTMLInputElement>(selectors.get('tabAddressInput')),
      toolbar: (field: HTMLElement): HTMLElement | null => field.closest<HTMLElement>(selectors.get('addressToolbar')),
      page: (): HTMLElement | null => this.#visiblePage(),
      site: this.#siteWindow,
      dropdown: selectors.get('omniDropdown'),
      navigation: (): HTMLElement | null => NavigationRow.find(document, selectors.get('nestedButtons')),
    });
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
}
