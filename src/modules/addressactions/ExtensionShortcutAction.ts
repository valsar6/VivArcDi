import type { BrowserExtensions, ToolbarExtension } from '../../core/browser/BrowserExtensions.js';
import type { Logger } from '../../core/support/Logger.js';
import type { AddressAction } from './AddressAction.js';
import { ExtensionIcon } from './ExtensionIcon.js';
import type { ExtensionIconSource } from './ExtensionIcon.js';
import type { PopupWindow } from './popups/PopupWindow.js';

const ICON_SIZE = 16;

export const extensionPopupGone = (id: string): string =>
  `extension ${id} has a popup and its toolbar button is gone: nothing was run`;

/** What the shortcut shows of an extension; without a badge tooltip the name is the label. */
export type ShortcutExtension = Pick<ToolbarExtension, 'id' | 'name'> &
  Partial<Pick<ToolbarExtension, 'badgeTooltip'>> &
  ExtensionIconSource;

export type ExtensionShortcutParts = [
  extension: ShortcutExtension,
  extensions: Pick<BrowserExtensions, 'execute'>,
  find: (id: string) => HTMLElement | null,
  windowId: () => Promise<number>,
  logger: Logger,
  window: Pick<PopupWindow, 'toggle'>,
];

export class ExtensionShortcutAction implements AddressAction {
  public readonly id = 'extensionShortcut';
  public readonly label: string;
  public readonly icon: string;
  public readonly needsAddress = false;
  public readonly attributes: Readonly<Record<string, string>>;
  #extension: ShortcutExtension;
  #extensions: Pick<BrowserExtensions, 'execute'>;
  #find: (id: string) => HTMLElement | null;
  #windowId: () => Promise<number>;
  #logger: Logger;
  #window: Pick<PopupWindow, 'toggle'>;

  /**
   * A face on the toolbar button of an extension: a click opens its popup window under the clicked button.
   *
   * @param parts In order: the extension to show; what runs its action when the toolbar button is
   * gone; how to find the native toolbar button by id; the id of this window; the logger that
   * receives the warning of an action that could not run; the popup window that shows the popup
   * of the extension.
   */
  constructor(...[extension, extensions, find, windowId, logger, window]: ExtensionShortcutParts) {
    this.#extension = extension;
    this.#extensions = extensions;
    this.#find = find;
    this.#windowId = windowId;
    this.#logger = logger;
    this.#window = window;
    this.label = extension.badgeTooltip || extension.name;
    this.attributes = { 'data-extension-id': extension.id };
    this.icon = ExtensionShortcutAction.#iconOf(extension);
  }

  static #iconOf(extension: ShortcutExtension): string {
    if (!ExtensionIcon.exists(extension)) {
      return ExtensionIcon.island(ICON_SIZE);
    }
    const src = ExtensionIcon.url(extension, ICON_SIZE);
    return `<img src="${src}" srcset="${ExtensionIcon.srcset(extension, ICON_SIZE)}" alt="" draggable="false">`;
  }

  /**
   * Opens or closes the popup window while the native toolbar button is there; when Vivaldi has
   * drawn it again and it is gone, runs the action of the extension, unless the action has a popup.
   *
   * @param anchor The button that was clicked.
   * @returns Resolves when the action ran; never rejects.
   */
  public async run(anchor: HTMLElement): Promise<void> {
    const { id } = this.#extension;
    const native = this.#find(id);
    if (native !== null) {
      this.#window.toggle(anchor);
      return;
    }
    try {
      const { popupUrl } = await this.#extensions.execute(id, await this.#windowId());
      if (popupUrl !== undefined) {
        this.#logger.warn(extensionPopupGone(id));
      }
    } catch (error) {
      this.#logger.error(`Could not run the action of extension ${id}`, error);
    }
  }
}
