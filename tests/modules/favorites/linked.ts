import type { Logger } from '../../../src/core/support/Logger.js';
import { silentLogger as reopenLogger } from '../reopen/fakes.js';
import { FolderTabs } from '../folders/fakes.js';

export const silentLogger: Logger = reopenLogger();

export const own = (data: Record<string, unknown>, favoriteId?: string, pinnedUrl?: string): string =>
  JSON.stringify({ ...data, vivarcdi: { ...(favoriteId === undefined ? {} : { favoriteId }), ...(pinnedUrl === undefined ? {} : { pinnedUrl }) } });

/** Folder tabs with `discard` and a parsed read of `vivExtData`. */
export class LinkingTabs extends FolderTabs {
  public extData(tabId: number): Record<string, unknown> {
    return JSON.parse(this.tabs.get(tabId)?.vivExtData ?? '{}') as Record<string, unknown>;
  }
}

/** Folder tabs whose pin rewrites `vivExtData` without VivArcDi's key, as Vivaldi does. */
export class PinDroppingTabs extends LinkingTabs {
  public failRepair = false;

  public override async update(tabId: number, properties: Record<string, unknown>): Promise<chrome.tabs.Tab> {
    if (properties['pinned'] === true) {
      const data = this.extData(tabId);
      delete data['vivarcdi'];
      const tab = this.tabs.get(tabId);
      if (tab !== undefined) {
        this.tabs.set(tabId, { ...tab, vivExtData: JSON.stringify(data) });
      }
      return super.update(tabId, properties);
    }
    if (this.failRepair && typeof properties['vivExtData'] === 'string' && this.tabs.get(tabId)?.pinned === true) {
      this.failRepair = false;
      throw new Error('the repair could not be written');
    }
    return super.update(tabId, properties);
  }
}
