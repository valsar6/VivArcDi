import type { Logger } from '../../../../src/core/support/Logger.js';
import { pageActionsSection } from '../../../../src/modules/addressactions/panel/PageActionsRow.js';
import type { PageActionsParts } from '../../../../src/modules/addressactions/panel/PageActionsRow.js';
import { PanelMenu } from '../../../../src/modules/addressactions/panel/PanelMenu.js';
import { PanelStatus } from '../../../../src/modules/addressactions/panel/PanelStatus.js';
import type { PanelHost, PanelSection } from '../../../../src/modules/addressactions/panel/SiteControlsPanel.js';
import { handle, PanelDocument, PanelNode } from './fakes.js';

export const TAB = { id: 12, url: 'https://example.com/a?b=1&c=2', title: 'Example & more' } as chrome.tabs.Tab;
export const QR_DATA_URL = `data:image/png;base64,${Buffer.from('png-bytes').toString('base64')}`;

export const settle = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

export class FakePageTools {
  public calls: unknown[][] = [];
  public qrAvailable = true;
  public translationAvailable = true;
  public accepts = true;
  public failing = new Set<'qrCode' | 'revertTranslation'>();

  public canMakeQrCode(): boolean {
    return this.qrAvailable;
  }

  public canTranslate(): boolean {
    return this.translationAvailable;
  }

  public async qrCode(url: string, tabId: number): Promise<string> {
    this.#record('qrCode', url, tabId);
    return QR_DATA_URL;
  }

  public async revertTranslation(tabId: number): Promise<boolean> {
    this.#record('revertTranslation', tabId);
    return this.accepts;
  }

  #record(call: 'qrCode' | 'revertTranslation', ...args: unknown[]): void {
    this.calls.push([call, ...args]);
    if (this.failing.has(call)) throw new Error(`${call} failed`);
  }
}

export class RecordingLogger {
  public warnings: unknown[][] = [];
  public errors: unknown[][] = [];

  public warn(...message: unknown[]): void {
    this.warnings.push(message);
  }

  public error(...message: unknown[]): void {
    this.errors.push(message);
  }

  public handle(): Logger {
    return this as unknown as Logger;
  }
}

export class FakeClipboardItem {
  constructor(public readonly items: Record<string, Blob>) {}
}

export interface RowOptions {
  tab?: () => Promise<chrome.tabs.Tab | undefined>;
  share?: (data: ShareData) => Promise<void>;
  withoutClipboardItem?: boolean;
  writeFails?: boolean;
  createFails?: boolean;
  captureButton?: () => HTMLElement | null;
  translateButton?: () => HTMLElement | null;
  translated?: (tabId: number) => boolean;
  tools?: FakePageTools;
}

export interface RowSetup {
  document: PanelDocument;
  tools: FakePageTools;
  logger: RecordingLogger;
  events: string[];
  created: string[];
  written: FakeClipboardItem[];
  capture: PanelNode;
  translate: PanelNode;
  /** The text of the status line. */
  status: () => string;
  open: () => { slot: PanelNode; section: PanelSection };
}

export function button(slot: PanelNode, id: string): PanelNode {
  const found = slot.querySelector(`button[data-vivarcdi-page-action="${id}"]`);
  if (found === null) throw new Error(`no page action ${id}`);
  return found;
}

function view(options: RowOptions, written: FakeClipboardItem[]): object {
  const clipboard = {
    write: async (items: FakeClipboardItem[]): Promise<void> => {
      if (options.writeFails === true) throw new Error('write refused');
      written.push(...items);
    },
  };
  return {
    navigator: { clipboard, ...(options.share === undefined ? {} : { share: options.share }) },
    ...(options.withoutClipboardItem === true ? {} : { ClipboardItem: FakeClipboardItem }),
  };
}

function hostOf(document: PanelDocument, events: string[], options: RowOptions, status: PanelStatus): PanelHost {
  return {
    document: document.handle(),
    anchor: handle(new PanelNode('button', document)),
    menu: new PanelMenu(document.handle(), handle(new PanelNode('div', document))),
    status,
    root: handle(new PanelNode('div', document)),
    close: (): void => void events.push('close'),
    tab: options.tab ?? (async (): Promise<chrome.tabs.Tab> => TAB),
  };
}

/** The page actions of one window, on a fake panel host; every `open` is one opening of the panel. */
export function pageActions(options: RowOptions = {}): RowSetup {
  const document = new PanelDocument();
  const tools = options.tools ?? new FakePageTools();
  const logger = new RecordingLogger();
  const events: string[] = [];
  const created: string[] = [];
  const written: FakeClipboardItem[] = [];
  const capture = new PanelNode('button', document);
  const translate = new PanelNode('button', document);
  Object.assign(document.defaultView, view(options, written));
  const parts: PageActionsParts = {
    pageTools: tools,
    translated: { has: options.translated ?? ((): boolean => false) },
    tabs: {
      create: async ({ url }): Promise<chrome.tabs.Tab> => {
        if (options.createFails === true) throw new Error('create failed');
        created.push(url ?? '');
        return {} as chrome.tabs.Tab;
      },
    },
    copyLink: { run: async (): Promise<void> => void events.push('copy link') },
    captureButton: options.captureButton ?? ((): HTMLElement => handle(capture)),
    translateButton: options.translateButton ?? ((): HTMLElement => handle(translate)),
    logger: logger.handle(),
  };
  const factory = pageActionsSection(parts);
  const status = new PanelStatus(document.handle());
  const open = (): { slot: PanelNode; section: PanelSection } => {
    const slot = new PanelNode('section', document);
    const section = factory(hostOf(document, events, options, status));
    section.start(handle(slot));
    return { slot, section };
  };
  return {
    status: () => status.element.textContent ?? '',
    document,
    tools,
    logger,
    events,
    created,
    written,
    capture,
    translate,
    open,
  };
}

export async function opened(options: RowOptions = {}): Promise<RowSetup & { slot: PanelNode; section: PanelSection }> {
  const setup = pageActions(options);
  const opening = setup.open();
  await settle();
  return { ...setup, ...opening };
}
