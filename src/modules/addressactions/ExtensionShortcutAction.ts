import type { BrowserExtensions, ToolbarExtension } from '../../core/browser/BrowserExtensions.js';
import type { Logger } from '../../core/support/Logger.js';
import { nativeClick } from '../../shared/dom/NativeClick.js';
import type { AddressAction } from './AddressAction.js';

const SMALL = 16;
const LARGE = 32;

export const extensionButtonMissing = (id: string): string =>
  `the toolbar button of extension ${id} was not found: the extension shortcut is off`;

export const extensionPopupGone = (id: string): string =>
  `extension ${id} has a popup and its toolbar button is gone: nothing was run`;

export type ExtensionShortcutParts = [
  extension: ToolbarExtension,
  extensions: Pick<BrowserExtensions, 'execute' | 'iconUrl'>,
  find: (id: string) => HTMLElement | null,
  windowId: () => Promise<number>,
  logger: Logger,
];

export class ExtensionShortcutAction implements AddressAction {
  public readonly id = 'extensionShortcut';
  public readonly label: string;
  public readonly icon: string;
  public readonly needsAddress = false;
  public readonly attributes: Readonly<Record<string, string>>;
  #extension: ToolbarExtension;
  #extensions: Pick<BrowserExtensions, 'execute'>;
  #find: (id: string) => HTMLElement | null;
  #windowId: () => Promise<number>;
  #logger: Logger;

  /**
   * A face on the toolbar button of an extension: a click presses that button as a pointer does.
   *
   * @param parts In order: the extension to show; what runs its action when the toolbar button is
   * gone; how to find the native toolbar button by id; the id of this window; the logger that
   * receives the warning of an action that could not run.
   */
  constructor(...[extension, extensions, find, windowId, logger]: ExtensionShortcutParts) {
    this.#extension = extension;
    this.#extensions = extensions;
    this.#find = find;
    this.#windowId = windowId;
    this.#logger = logger;
    this.label = extension.badgeTooltip === '' ? extension.name : extension.badgeTooltip;
    this.attributes = { 'data-extension-id': extension.id };
    const small = extensions.iconUrl(extension.id, SMALL);
    const large = extensions.iconUrl(extension.id, LARGE);
    this.icon = `<img src="${small}" srcset="${small} 1x, ${large} 2x" alt="" draggable="false">`;
  }

  /**
   * Presses the native toolbar button; when Vivaldi has drawn it again and it is gone, runs the
   * action of the extension, unless the action has a popup.
   *
   * @returns Resolves when the action ran; never rejects.
   */
  public async run(): Promise<void> {
    const { id } = this.#extension;
    const native = this.#find(id);
    if (native !== null) {
      nativeClick(native);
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
