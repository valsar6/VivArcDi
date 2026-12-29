import type { BookmarkNode } from '../../../src/core/browser/bookmarks/BookmarkNode.js';
import { Logger } from '../../../src/core/support/Logger.js';
import { WorkspaceRoots } from '../../../src/modules/folders/tree/WorkspaceRoots.js';
import { ArcImport } from '../../../src/settings/arcimport/ArcImport.js';
import type { ArcOptions } from '../../../src/settings/arcimport/ArcOptions.js';
import type { WantedColor } from '../../../src/settings/arcimport/SpaceColorRequests.js';
import type { SpaceOutcome } from '../../../src/settings/arcimport/SpaceRequests.js';
import { SilentSink } from '../../loader/fakes.js';
import { WritableChrome } from '../../modules/folders/fakes.js';

export interface MadeItem {
  id: string;
  title?: string;
  childrenIds?: string[];
  data?: Record<string, unknown>;
}

export const tab = (id: string, savedURL: string, title?: string): MadeItem => ({ id, ...(title === undefined ? {} : { title }), data: { tab: { savedURL, savedTitle: `Page ${id}` } } });
export const list = (id: string, title: string, ...childrenIds: string[]): MadeItem => ({ id, title, childrenIds, data: { list: {} } });
export const split = (id: string, ...childrenIds: string[]): MadeItem => ({ id, childrenIds, data: { splitView: {} } });
export const holder = (id: string, ...childrenIds: string[]): MadeItem => ({ id, childrenIds, data: { itemContainer: {} } });

export interface MadeSpace {
  title?: string;
  newContainerIDs: unknown[];
  customInfo?: object;
}

/** The text of a made-up sidebar file, with the ids Arc writes between its objects. */
export function sidebarFile(items: MadeItem[], spaces: MadeSpace[], topAppsContainerIDs: unknown[] = []): string {
  return JSON.stringify({
    version: 1,
    sidebar: {
      containers: [
        { global: {} },
        {
          items: items.flatMap((item) => [item.id, item]),
          spaces: spaces.flatMap((space, index) => [`space-${index}`, { id: `space-${index}`, ...space }]),
          topAppsContainerIDs,
        },
      ],
    },
  });
}

export const space = (title: string, pinned: string, open: string): MadeSpace => ({ title, newContainerIDs: [{ pinned: {} }, pinned, { unpinned: { _0: {} } }, open] });

/** Home with a folder, a nested folder and two open tabs, Work with a split view, and Favorites of two profiles. */
export const EXAMPLE = sidebarFile(
  [
    holder('fav-1', 'mail', 'cal'),
    holder('fav-2', 'mail-again', 'music'),
    tab('mail', 'https://mail.example/', 'Mail'),
    tab('cal', 'https://calendar.example/', 'Calendar'),
    tab('mail-again', 'https://mail.example', 'Mail too'),
    tab('music', 'https://music.example/', 'Music'),
    holder('home-pinned', 'news', 'trips'),
    holder('home-open', 'shop', 'arc-page', 'search'),
    tab('news', 'https://news.example/'),
    list('trips', 'Trips', 'rome', 'hotels'),
    tab('rome', 'https://rome.example/?day=1', 'Rome'),
    list('hotels', 'Hotels', 'inn'),
    tab('inn', 'https://inn.example/', 'Inn'),
    tab('shop', 'https://shop.example/', 'Shop'),
    tab('arc-page', 'arc://settings', 'Settings'),
    tab('search', 'https://search.example/', 'Search'),
    holder('work-pinned', 'pair', 'arc-boost'),
    holder('work-open'),
    split('pair', 'code', 'docs'),
    tab('code', 'https://code.example/', 'Code'),
    tab('docs', 'https://docs.example/', 'Docs'),
    tab('arc-boost', 'arc://boost', 'Boost'),
  ],
  [space('Home', 'home-pinned', 'home-open'), space('Work', 'work-pinned', 'work-open')],
  [{ default: true }, 'fav-1', { custom: 'second' }, 'fav-2'],
);

export const TREE: BookmarkNode[] = [
  {
    id: '0',
    title: '',
    children: [
      {
        id: '1',
        title: 'Bookmarks',
        children: [
          { id: '10', title: 'Favorites', children: [{ id: '11', title: 'My mail', url: 'https://mail.example/' }] },
          { id: '2', title: 'VivArcDi', children: [{ id: '20', title: 'Home', children: [{ id: '21', title: 'Trips', children: [{ id: '22', title: 'Mine', url: 'https://mine.example/' }] }] }] },
        ],
      },
    ],
  },
];

export const OPTIONS: ArcOptions = {
  favoritesFolder: ['Favorites'],
  maxTiles: 12,
  roots: new WorkspaceRoots({ root: '', workspaces: {}, workspacesBase: 'VivArcDi' }),
  maxDepth: 3,
  syncFolder: 'VivArcDi Sync',
};

/** The tree under a folder as indented lines, links with their address. */
export function outline(chrome: WritableChrome, title: string): string[] {
  const find = (nodes: BookmarkNode[]): BookmarkNode | undefined => nodes.flatMap((node) => (node.title === title && node.children !== undefined ? [node] : (find(node.children ?? []) ?? []))).at(0);
  const lines = (nodes: BookmarkNode[], indent: string): string[] =>
    nodes.flatMap((node) => [node.url === undefined ? `${indent}${node.title}/` : `${indent}${node.title} ${node.url}`, ...lines(node.children ?? [], `${indent}  `)]);
  return lines(find(chrome.tree)?.children ?? [], '');
}

export interface World {
  chrome: WritableChrome;
  importing: ArcImport;
  sink: SilentSink;
  /** What the bookmarks held when the workspaces were asked for, and the names asked for. */
  asked: Array<{ names: readonly string[]; created: string[] }>;
  colored: WantedColor[];
  pauses: number;
}

export function world({ options = OPTIONS, outcome }: { options?: ArcOptions; outcome?: (names: readonly string[]) => SpaceOutcome } = {}): World {
  const chrome = new WritableChrome(TREE);
  const sink = new SilentSink();
  const asked: World['asked'] = [];
  const colored: WantedColor[] = [];
  const made: World = {
    chrome,
    sink,
    asked,
    colored,
    pauses: 0,
    importing: new ArcImport({
      writer: chrome.writer,
      options: { read: () => Promise.resolve(options) },
      requests: () => ({
        ask: (names): Promise<SpaceOutcome> => {
          asked.push({ names, created: [...chrome.created] });
          return Promise.resolve(outcome?.(names) ?? { created: names.length, missing: [] });
        },
      }),
      colors: () => ({
        give: (wanted): Promise<{ colored: number; colorsLeftOut: number }> => {
          colored.push(...wanted);
          return Promise.resolve({ colored: wanted.length, colorsLeftOut: 0 });
        },
      }),
      pause: (): Promise<void> => {
        made.pauses += 1;
        return Promise.resolve();
      },
      logger: new Logger('test', sink),
    }),
  };
  return made;
}

/** The look of an Arc theme made of a gradient. */
export const arcGradient = (baseColors: unknown[], modifiers: object = {}): object => ({ style: { color: { _0: { blendedGradient: { _0: { baseColors, overlayColors: [], modifiers } } } } } });

/** The `customInfo` of an Arc space with a background. */
export const arcTheme = (background: unknown): object => ({ iconType: { emoji_v2: '🏠' }, windowTheme: { background } });
