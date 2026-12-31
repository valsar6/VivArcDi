import type { ModuleContext } from '../../core/boot/Module.js';
import type { AddressActionsOptions } from './AddressActionsOptions.js';
import type { CopyLinkAction } from './CopyLinkAction.js';
import type { ExtensionButtons } from './ExtensionButtons.js';
import { NativePageButtons } from './NativePageButtons.js';
import { ExtensionGrid } from './panel/ExtensionGrid.js';
import { pageActionsSection } from './panel/PageActionsRow.js';
import { PanelFooter } from './panel/PanelFooter.js';
import { SiteControlsPanel } from './panel/SiteControlsPanel.js';
import type { PanelSectionFactories, PanelSectionFactory } from './panel/SiteControlsPanel.js';
import { SiteHeader } from './panel/SiteHeader.js';
import { SiteSettingsRows } from './panel/SiteSettingsRows.js';
import type { TranslatedTabs } from './panel/TranslatePageAction.js';
import type { PopupWindowDependencies } from './popups/PopupWindow.js';
import { SiteControlsPopupWindow } from './popups/SiteControlsPopupWindow.js';
import type { WindowIdentity } from './WindowIdentity.js';

export interface SiteControlsWindowBuilderParts {
  context: ModuleContext<AddressActionsOptions>;
  popup: PopupWindowDependencies;
  window: WindowIdentity;
  extensions: ExtensionButtons;
  copyLink: Pick<CopyLinkAction, 'run'>;
  translated: Pick<TranslatedTabs, 'has'>;
}

export class SiteControlsWindowBuilder {
  /**
   * Puts the site controls panel together with the services of the window. Call it once per window.
   *
   * @param parts What the module may use and what the sections act on.
   * @returns The popup window of the panel.
   */
  public static build(parts: SiteControlsWindowBuilderParts): SiteControlsPopupWindow {
    const { document, tabs } = parts.context;
    const sections = SiteControlsWindowBuilder.#sections(parts);
    const activeTab = async (): Promise<chrome.tabs.Tab | undefined> =>
      (await tabs.query({ active: true, currentWindow: true }))[0];
    return new SiteControlsPopupWindow(parts.popup, {
      create: (close, anchor) => new SiteControlsPanel({ document, anchor, close, activeTab, sections }),
      onTabActivated: (listener) => SiteControlsWindowBuilder.#followTabs(parts, listener),
    });
  }

  static #sections(parts: SiteControlsWindowBuilderParts): PanelSectionFactories {
    const { document, selectors, tabs, logger, pageTools, siteSettings } = parts.context;
    const { copyLink, translated } = parts;
    const captureButton = (): HTMLElement | null => document.querySelector<HTMLElement>(selectors.get('captureButton'));
    const translateButton = (): HTMLElement | null => NativePageButtons.find(document);
    const settings = { siteSettings, tabs, logger };
    const navigator = document.defaultView?.navigator as { platform?: string } | undefined;
    const platform = navigator?.platform ?? '';
    return {
      site: (host) => new SiteHeader(host, settings),
      pageActions: pageActionsSection({ pageTools, translated, tabs, copyLink, captureButton, translateButton, logger }),
      extensions: SiteControlsWindowBuilder.#grid(parts),
      siteSettings: (host) => new SiteSettingsRows(host, settings),
      footer: (host) => new PanelFooter(host, { ...settings, platform }),
    };
  }

  static #grid({ context, extensions, window }: SiteControlsWindowBuilderParts): PanelSectionFactory | null {
    const { pinned } = extensions;
    if (pinned === null) {
      return null;
    }
    const { tabs, logger, runtime, extensions: api } = context;
    return (host) => {
      const reading = extensions.read();
      return new ExtensionGrid(host, {
        extensions: {
          installed: async () => (await reading).installed,
          toolbarExtensions: async () => (await reading).toolbar,
          setEnabled: (id, enabled) => api.setEnabled(id, enabled),
          showExtensionOptions: (id, windowId) => api.showExtensionOptions(id, windowId),
        },
        pinned,
        tabs,
        ownId: runtime.extensionId,
        windowId: () => window.requireId(),
        run: (extension, anchor) => extensions.run(extension, anchor),
        changed: () => void extensions.refresh(),
        logger,
      });
    };
  }

  static #followTabs({ context, window }: SiteControlsWindowBuilderParts, listener: () => void): () => void {
    try {
      return context.tabs.onActivated(({ windowId }) => {
        if (window.id === undefined || windowId === window.id) {
          listener();
        }
      });
    } catch {
      return () => undefined;
    }
  }
}
