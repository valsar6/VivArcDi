import { GuardedStorage } from '../../../../src/core/boot/GuardedStorage.js';
import type { InstalledExtension, ToolbarExtension } from '../../../../src/core/browser/BrowserExtensions.js';
import { PersistentStorage } from '../../../../src/core/browser/PersistentStorage.js';
import type { NoticeBoard } from '../../../../src/core/dom/Notices.js';
import type { Logger } from '../../../../src/core/support/Logger.js';
import { ExtensionGrid } from '../../../../src/modules/addressactions/panel/ExtensionGrid.js';
import { PanelMenu } from '../../../../src/modules/addressactions/panel/PanelMenu.js';
import { PanelStatus } from '../../../../src/modules/addressactions/panel/PanelStatus.js';
import type { PanelHost } from '../../../../src/modules/addressactions/panel/SiteControlsPanel.js';
import { PinnedExtensions } from '../../../../src/modules/addressactions/PinnedExtensions.js';
import { silentLogger } from '../../reopen/fakes.js';
import { FakeLogger } from '../popups/fakes.js';
import { toolbarExtension } from '../fakes.js';
import { handle, PanelDocument, PanelNode } from './fakes.js';

export const OWN_ID = 'own';
export const WINDOW_ID = 7;

const NO_NOTICES: NoticeBoard = { once: (): void => undefined, show: (): void => undefined };

export const settle = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

export function installed(id: string, overrides: Partial<InstalledExtension> = {}): InstalledExtension {
  return {
    id,
    name: `Extension ${id}`,
    type: 'extension',
    enabled: true,
    mayDisable: true,
    optionsUrl: '',
    icons: [{ size: 128, url: '' }],
    ...overrides,
  };
}

export class GridExtensions {
  public list: InstalledExtension[] = [];
  public order: string[] = [];
  public actionIcon = '';
  public reads = 0;
  public turned: Array<[string, boolean]> = [];
  public options: Array<[string, number]> = [];
  public failing = new Set<'installed' | 'setEnabled' | 'showExtensionOptions'>();

  public async installed(): Promise<InstalledExtension[]> {
    this.reads += 1;
    this.#maybeFail('installed');
    return this.list.map((extension) => ({ ...extension }));
  }

  public async toolbarExtensions(): Promise<ToolbarExtension[]> {
    return this.order.map((id) => toolbarExtension(id, { badgeIcon: this.actionIcon }));
  }

  public async setEnabled(id: string, enabled: boolean): Promise<void> {
    this.turned.push([id, enabled]);
    this.#maybeFail('setEnabled');
  }

  public async showExtensionOptions(id: string, windowId: number): Promise<void> {
    this.options.push([id, windowId]);
    this.#maybeFail('showExtensionOptions');
  }

  #maybeFail(call: 'installed' | 'setEnabled' | 'showExtensionOptions'): void {
    if (this.failing.has(call)) throw new Error(`${call} failed`);
  }
}

export interface GridSetup {
  document: PanelDocument;
  anchor: PanelNode;
  slot: PanelNode;
  grid: ExtensionGrid;
  extensions: GridExtensions;
  pinned: PinnedExtensions;
  logger: FakeLogger;
  created: string[];
  ran: Array<[string, unknown]>;
  events: string[];
  status: () => string;
  tile: (id: string) => PanelNode;
  open: (id: string) => void;
  items: () => string[];
  item: (id: string) => PanelNode;
}

export interface GridOptions {
  list?: InstalledExtension[];
  order?: string[];
  pins?: string[];
  prepare?: (extensions: GridExtensions) => void;
  createFails?: boolean;
}

function pinnedWith(ids: string[]): PinnedExtensions {
  const memory = new PersistentStorage(new Map(), null, undefined, silentLogger());
  const pinned = new PinnedExtensions(new GuardedStorage(memory, NO_NOTICES, silentLogger()));
  ids.forEach((id) => pinned.pin(id));
  return pinned;
}

function lookups(slot: PanelNode): Pick<GridSetup, 'tile' | 'open' | 'items' | 'item'> {
  const found = (selector: string): PanelNode => {
    const node = slot.querySelector(selector);
    if (node === null) throw new Error(`nothing matches ${selector}`);
    return node;
  };
  const tile = (id: string): PanelNode => found(`button[data-vivarcdi-extension-tile][data-extension-id="${id}"]`);
  return {
    tile,
    open: (id: string): void => void tile(id).fire('contextmenu'),
    items: (): string[] =>
      slot.querySelectorAll('button[data-vivarcdi-item]').map((node) => node.getAttribute('data-vivarcdi-item') ?? ''),
    item: (id: string): PanelNode => found(`button[data-vivarcdi-item="${id}"]`),
  };
}

/** A started extension section on a fake panel host, without waiting for its list. */
export function startGrid({ list = [], order = [], pins = [], prepare, createFails }: GridOptions = {}): GridSetup {
  const document = new PanelDocument();
  const anchor = new PanelNode('button', document);
  const slot = new PanelNode('section', document);
  const extensions = Object.assign(new GridExtensions(), { list, order });
  prepare?.(extensions);
  const pinned = pinnedWith(pins);
  const logger = new FakeLogger();
  const created: string[] = [];
  const ran: Array<[string, unknown]> = [];
  const events: string[] = [];
  const status = new PanelStatus(document.handle());
  const heading = new PanelNode('h2', document);
  heading.textContent = 'Extensions';
  slot.append(heading);
  const host: PanelHost = {
    document: document.handle(),
    anchor: handle(anchor),
    menu: new PanelMenu(document.handle(), handle(new PanelNode('div', document))),
    status,
    root: handle(new PanelNode('div', document)),
    close: (): void => void events.push('close'),
    tab: async (): Promise<undefined> => undefined,
  };
  const grid = new ExtensionGrid(host, {
    extensions,
    pinned,
    tabs: {
      create: async ({ url }): Promise<chrome.tabs.Tab> => {
        if (createFails === true) throw new Error('create failed');
        created.push(url ?? '');
        return {} as chrome.tabs.Tab;
      },
    },
    ownId: OWN_ID,
    windowId: async (): Promise<number> => WINDOW_ID,
    run: (extension, from): void => {
      events.push('run');
      ran.push([extension.id, from]);
    },
    changed: (): void => void events.push('changed'),
    logger: logger as unknown as Logger,
  });
  grid.start(handle(slot));
  return {
    status: () => status.element.textContent ?? '',
    document,
    anchor,
    slot,
    grid,
    extensions,
    pinned,
    logger,
    created,
    ran,
    events,
    ...lookups(slot),
  };
}

/** The same section after its list arrived. */
export async function filledGrid(options: GridOptions = {}): Promise<GridSetup> {
  const setup = startGrid(options);
  await settle();
  return setup;
}
