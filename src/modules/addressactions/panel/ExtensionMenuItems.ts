import type { BrowserExtensions, InstalledExtension } from '../../../core/browser/BrowserExtensions.js';
import type { Logger } from '../../../core/support/Logger.js';
import type { PinnedExtensions } from '../PinnedExtensions.js';
import type { PanelMenuItem } from './PanelMenu.js';
import { PANEL_ITEMS, PANEL_LOGS, PANEL_REASONS } from './PanelTexts.js';

export interface ExtensionMenuParts {
  extensions: Pick<BrowserExtensions, 'setEnabled' | 'showExtensionOptions'>;
  pinned: Pick<PinnedExtensions, 'has' | 'pin' | 'unpin'>;
  windowId: () => Promise<number>;
  /** Closes the panel and runs the action of the extension. */
  run: (extension: InstalledExtension) => void;
  /** Called after an extension was turned on or off. */
  changed: () => void;
  logger: Logger;
}

type ItemId = keyof typeof PANEL_ITEMS;

const item = (id: ItemId, run: () => void): PanelMenuItem => ({ id, label: PANEL_ITEMS[id], run });

export class ExtensionMenuItems {
  #parts: ExtensionMenuParts;
  #failed = new Set<string>();

  /**
   * The items of the menu of an extension, by its state. A turn on or off that failed stays off for as
   * long as this object lives, one opening of the panel.
   *
   * @param parts What the items act on.
   */
  constructor(parts: ExtensionMenuParts) {
    this.#parts = parts;
  }

  /**
   * @param extension The extension; its `enabled` follows a successful turn on or off.
   * @param redraw Called after an item changed what the tile or the menu show.
   * @returns The items to show now, in order.
   */
  public of(extension: InstalledExtension, redraw: () => void): PanelMenuItem[] {
    const run = extension.enabled ? [item('run', () => this.#parts.run(extension))] : [];
    const options = extension.optionsUrl === '' ? [] : [item('options', () => void this.#options(extension.id))];
    return [...run, this.#pin(extension.id, redraw), this.#turn(extension, redraw), ...options];
  }

  #pin(id: string, redraw: () => void): PanelMenuItem {
    const { pinned } = this.#parts;
    const pin = pinned.has(id) ? 'unpin' : 'pin';
    return item(pin, () => {
      pinned[pin](id);
      redraw();
    });
  }

  #turn(extension: InstalledExtension, redraw: () => void): PanelMenuItem {
    const turn = item(extension.enabled ? 'turn-off' : 'turn-on', () => void this.#setEnabled(extension, redraw));
    const reason = this.#whyNotTurned(extension);
    return reason === null ? turn : { ...turn, disabledReason: reason };
  }

  #whyNotTurned({ id, mayDisable }: InstalledExtension): string | null {
    if (!mayDisable) return PANEL_REASONS.cannotTurnOff;
    return this.#failed.has(id) ? PANEL_REASONS.changeFailed : null;
  }

  async #setEnabled(extension: InstalledExtension, redraw: () => void): Promise<void> {
    const enabled = !extension.enabled;
    try {
      await this.#parts.extensions.setEnabled(extension.id, enabled);
      extension.enabled = enabled;
      this.#parts.changed();
    } catch (error) {
      this.#fail(extension.id, enabled, error);
    }
    redraw();
  }

  #fail(id: string, enabled: boolean, error: unknown): void {
    if (this.#failed.has(id)) return;
    this.#failed.add(id);
    this.#parts.logger.error(PANEL_LOGS.extensionNotTurned(enabled ? 'on' : 'off', id), error);
  }

  async #options(id: string): Promise<void> {
    const { extensions, windowId, logger } = this.#parts;
    try {
      await extensions.showExtensionOptions(id, await windowId());
    } catch (error) {
      logger.error(`could not open the options of extension ${id}`, error);
    }
  }
}
