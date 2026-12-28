import { GuardedStorage } from '../../../src/core/boot/GuardedStorage.js';
import type { InstalledExtension } from '../../../src/core/browser/BrowserExtensions.js';
import { BrowserPageTools } from '../../../src/core/browser/BrowserPageTools.js';
import { BrowserSiteSettings } from '../../../src/core/browser/BrowserSiteSettings.js';
import { PersistentStorage } from '../../../src/core/browser/PersistentStorage.js';
import type { VersionedStorage } from '../../../src/core/browser/StoredFormat.js';
import type { NoticeBoard } from '../../../src/core/dom/Notices.js';
import type { FakeClipboard } from '../copyurl/fakes.js';
import type { FakeElement } from '../peek/fakes.js';
import { silentLogger } from '../reopen/fakes.js';
import { EXTENSION_SELECTOR, FakeExtensions } from './fakes.js';
import type { ExtensionButton, ToolbarExtensionShape } from './fakes.js';
import { PanelDocument } from './panel/fakes.js';

export const OWN_ID = 'own';
export const WINDOW_ID = 1;

export const NO_NOTICES: NoticeBoard = { once: (): void => undefined, show: (): void => undefined };

export function memoryStorage(): VersionedStorage {
  const memory = new PersistentStorage(new Map(), null, undefined, silentLogger());
  return new GuardedStorage(memory, NO_NOTICES, silentLogger());
}

/** What the module takes from its context besides the document, the tabs, the options and the extensions. */
export function windowServices(priv = false): Record<string, unknown> {
  return {
    runtime: { extensionId: OWN_ID },
    windows: {
      available: true,
      current: async (): Promise<{ id: number; incognito: boolean }> => ({ id: WINDOW_ID, incognito: priv }),
    },
    pageTools: new BrowserPageTools(undefined, undefined),
    siteSettings: new BrowserSiteSettings(undefined, undefined, silentLogger()),
    notices: NO_NOTICES,
  };
}

/** A document that builds panel nodes and finds the elements of Vivaldi by their selector. */
export class ModuleDocument extends PanelDocument {
  constructor(
    public elements: Record<string, FakeElement>,
    clipboard: FakeClipboard,
    public natives: ExtensionButton[] = [],
  ) {
    super();
    Object.assign(this.defaultView, { navigator: { clipboard } });
  }

  public querySelector(selector: string): FakeElement | null {
    return this.elements[selector] ?? null;
  }

  public querySelectorAll(selector: string): FakeElement[] {
    return selector === EXTENSION_SELECTOR ? this.natives : [];
  }
}

/** The toolbar list of `FakeExtensions` plus the installed items and the writes of the panel. */
export class ModuleExtensions extends FakeExtensions {
  public reads = 0;
  public off = new Set<string>();
  public others: InstalledExtension[] = [];

  constructor(list: ToolbarExtensionShape[]) {
    super(list);
  }

  public async installed(): Promise<InstalledExtension[]> {
    this.reads += 1;
    const listed = this.list.map(({ id, name }) => ({
      id,
      name,
      type: 'extension',
      enabled: !this.off.has(id),
      mayDisable: true,
      optionsUrl: '',
      icons: [{ size: 128, url: '' }],
    }));
    return [...listed, ...this.others];
  }

  public async setEnabled(id: string, enabled: boolean): Promise<void> {
    if (enabled) {
      this.off.delete(id);
    } else {
      this.off.add(id);
    }
  }

  public async showExtensionOptions(): Promise<void> {}
}
