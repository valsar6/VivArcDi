import type { PrefChangeListener, PrefsApi } from '../../../src/core/browser/BrowserPrefs.js';
import { BrowserPrefs } from '../../../src/core/browser/BrowserPrefs.js';
import { Logger } from '../../../src/core/support/Logger.js';
import { DomDocument, DomNode } from '../../core/dom.js';
import { SilentSink } from '../../loader/fakes.js';
import { MemoryStorage } from '../reopen/fakes.js';
import { WaveController } from '../../../src/modules/toolbarwaves/WaveController.js';
import { WaveFactory } from '../../../src/modules/toolbarwaves/WaveFactory.js';
import { WaveMarker } from '../../../src/modules/toolbarwaves/WaveMarker.js';
import { WaveStore } from '../../../src/modules/toolbarwaves/WaveStore.js';
import type { ToolbarLists } from '../../../src/modules/toolbarwaves/WaveStrategy.js';

export const BEFORE_KEY = 'vivaldi.toolbars.tabbar_before';
export const AFTER_KEY = 'vivaldi.toolbars.tabbar_after';
export const MARK = 'data-vivarcdi-wave';

export const VIVALDI_DEFAULTS: ToolbarLists = {
  before: ['WorkspaceButton'],
  after: ['NewTab', 'FlexibleSpacer', 'TabButton'],
};

export const CUSTOM: ToolbarLists = {
  before: ['WorkspaceButton', 'Divider', 'SyncedTabs'],
  after: ['TabButton', 'PanelWidthSpacer'],
};

export const RIPPLE: ToolbarLists = {
  before: ['WorkspaceButton', 'FlexibleSpacer', 'TabsTrash', 'TabButton'],
  after: [],
};

export const SWELL: ToolbarLists = {
  before: ['WorkspaceButton', 'FlexibleSpacer', 'SyncedTabs'],
  after: ['FlexibleSpacer', 'TabsTrash', 'FlexibleSpacer', 'NewTab'],
};

export const BREAKING: ToolbarLists = {
  before: ['Spacer'],
  after: ['FlexibleSpacer', 'WorkspaceButton', 'FlexibleSpacer', 'NewTab'],
};

export const ADDRESS_FIELD = 'AddressField';

export const USER_LISTS: ToolbarLists = {
  before: ['WorkspaceButton', 'TabButton', 'Extensions', 'FlexibleSpacer', ADDRESS_FIELD, 'Spacer'],
  after: ['NewTab', 'FlexibleSpacer', 'FlexibleSpacer', 'UpdateButton'],
};

export const NAVIGATION = ['Back', 'Forward', 'Reload'];

export const USER_WITHOUT_ADDRESS: ToolbarLists = {
  before: ['WorkspaceButton', 'TabButton', 'Extensions', 'ReadingList', 'FlexibleSpacer', 'Spacer'],
  after: ['NewTab', 'FlexibleSpacer', 'FlexibleSpacer', 'UpdateButton'],
};

export const settle = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

export interface PrefWrite {
  path: string;
  value: unknown;
}

const listOf = (value: unknown): string[] => (Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []);

/** Vivaldi's preferences without `set`: a Vivaldi that cannot write the toolbar lists. */
export class FakePrefs implements PrefsApi {
  public values = new Map<string, unknown>();
  public writes: PrefWrite[] = [];
  public listeners = new Set<PrefChangeListener>();
  public log: string[] | null = null;
  public onChanged: PrefsApi['onChanged'] = {
    addListener: (listener): void => void this.listeners.add(listener),
    removeListener: (listener): void => void this.listeners.delete(listener),
  };

  constructor(lists: ToolbarLists | null = VIVALDI_DEFAULTS) {
    if (lists !== null) {
      this.values.set(BEFORE_KEY, [...lists.before]);
      this.values.set(AFTER_KEY, [...lists.after]);
    }
  }

  public get(key: string, callback: (result: { value?: unknown } | undefined) => void): void {
    callback(this.values.has(key) ? { value: this.values.get(key) } : {});
  }

  public edit(path: string, value: unknown): void {
    this.values.set(path, value);
    this.listeners.forEach((listener) => listener(path, value));
  }

  public lists(): ToolbarLists {
    return { before: listOf(this.values.get(BEFORE_KEY)), after: listOf(this.values.get(AFTER_KEY)) };
  }
}

/** Vivaldi's preferences: `set` takes one object, records it and announces the change at once. */
export class WritablePrefs extends FakePrefs {
  public set = (change: PrefWrite): void => {
    this.log?.push('write');
    this.writes.push({ path: change.path, value: change.value });
    this.edit(change.path, change.value);
  };
}

export class OrderedStorage extends MemoryStorage {
  public log: string[] = [];

  public override save(key: string, value: string): Promise<'saved'> {
    this.log.push('save');
    return super.save(key, value);
  }
}

export class BodyDocument extends DomDocument {
  public body = new DomNode('body', this);
}

export const asBodyDocument = (document: BodyDocument): Document => document as unknown as Document;

export interface ControllerSetup {
  prefs: FakePrefs;
  storage: OrderedStorage;
  store: WaveStore;
  document: BodyDocument;
  sink: SilentSink;
  controller: WaveController;
  waves: WaveFactory;
}

export function controllerSetUp(lists: ToolbarLists | null = VIVALDI_DEFAULTS, waves: WaveFactory = new WaveFactory(VIVALDI_DEFAULTS), writable = true): ControllerSetup {
  const prefs = writable ? new WritablePrefs(lists) : new FakePrefs(lists);
  const storage = new OrderedStorage();
  prefs.log = storage.log;
  const document = new BodyDocument();
  const sink = new SilentSink();
  const store = new WaveStore(storage);
  const controller = new WaveController({ prefs: new BrowserPrefs(prefs), store, marker: new WaveMarker(asBodyDocument(document)), waves, logger: new Logger('test', sink) });
  return { prefs, storage, store, document, sink, controller, waves };
}

export const bodyMark = (document: BodyDocument): string | null => document.body.getAttribute(MARK);

export const silent = (): Logger => new Logger('test', new SilentSink());
