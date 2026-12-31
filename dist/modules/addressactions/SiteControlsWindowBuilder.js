import { NativePageButtons } from "./NativePageButtons.js";
import { ExtensionGrid } from "./panel/ExtensionGrid.js";
import { pageActionsSection } from "./panel/PageActionsRow.js";
import { PanelFooter } from "./panel/PanelFooter.js";
import { SiteControlsPanel } from "./panel/SiteControlsPanel.js";
import { SiteHeader } from "./panel/SiteHeader.js";
import { SiteSettingsRows } from "./panel/SiteSettingsRows.js";
import { SiteControlsPopupWindow } from "./popups/SiteControlsPopupWindow.js";
class SiteControlsWindowBuilder {
  /**
   * Puts the site controls panel together with the services of the window. Call it once per window.
   *
   * @param parts What the module may use and what the sections act on.
   * @returns The popup window of the panel.
   */
  static build(parts) {
    const { document, tabs } = parts.context;
    const sections = SiteControlsWindowBuilder.#sections(parts);
    const activeTab = async () => (await tabs.query({ active: true, currentWindow: true }))[0];
    return new SiteControlsPopupWindow(parts.popup, {
      create: (close, anchor) => new SiteControlsPanel({ document, anchor, close, activeTab, sections }),
      onTabActivated: (listener) => SiteControlsWindowBuilder.#followTabs(parts, listener)
    });
  }
  static #sections(parts) {
    const { document, selectors, tabs, logger, pageTools, siteSettings } = parts.context;
    const { copyLink, translated } = parts;
    const captureButton = () => document.querySelector(selectors.get("captureButton"));
    const translateButton = () => NativePageButtons.find(document);
    const settings = { siteSettings, tabs, logger };
    const navigator = document.defaultView?.navigator;
    const platform = navigator?.platform ?? "";
    return {
      site: (host) => new SiteHeader(host, settings),
      pageActions: pageActionsSection({ pageTools, translated, tabs, copyLink, captureButton, translateButton, logger }),
      extensions: SiteControlsWindowBuilder.#grid(parts),
      siteSettings: (host) => new SiteSettingsRows(host, settings),
      footer: (host) => new PanelFooter(host, { ...settings, platform })
    };
  }
  static #grid({ context, extensions, window }) {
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
          showExtensionOptions: (id, windowId) => api.showExtensionOptions(id, windowId)
        },
        pinned,
        tabs,
        ownId: runtime.extensionId,
        windowId: () => window.requireId(),
        run: (extension, anchor) => extensions.run(extension, anchor),
        changed: () => void extensions.refresh(),
        logger
      });
    };
  }
  static #followTabs({ context, window }, listener) {
    try {
      return context.tabs.onActivated(({ windowId }) => {
        if (window.id === void 0 || windowId === window.id) {
          listener();
        }
      });
    } catch {
      return () => void 0;
    }
  }
}
export {
  SiteControlsWindowBuilder
};
