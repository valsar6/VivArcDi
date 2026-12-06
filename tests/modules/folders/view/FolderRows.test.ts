import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FolderRows } from '../../../../src/modules/folders/view/FolderRows.js';
import type { Row, RowSources } from '../../../../src/modules/folders/view/FolderRows.js';
import type { StoredFormat, StoredRead } from '../../../../src/core/browser/StoredFormat.js';
import { FolderTree } from '../../../../src/shared/links/FolderTree.js';
import { OpenFolders } from '../../../../src/modules/folders/tree/OpenFolders.js';
import type { LinkRef, OpenTab } from '../../../../src/shared/links/OpenLinks.js';
import { silentLogger, MemoryStorage } from '../../reopen/fakes.js';
import { folder, link } from '../fakes.js';

const entries = FolderTree.build(
  [
    folder('10', 'Hobbies', [
      link('11', 'Mahjong Soul', 'https://mahjongsoul.game.yo-star.com/'),
      folder('12', 'Nix', [link('13', 'Nix manual', 'https://nixos.org/manual')]),
    ]),
    folder('20', 'Music', [link('21', 'Radio', 'https://radio.example/')]),
  ],
  3,
);

const describe = (rows: Row[]): string[] => rows.map((row) => `${row.depth}:${row.title}${row.kind === 'link' && row.tab ? '*' : ''}`);

const isLink = (row: Row): boolean => row.kind === 'link';

const tabOf = (key: string | null, title?: string): OpenTab => ({ tabId: 1, title, key, favIconUrl: undefined, active: false, unloaded: false });

const tabFor = (...open: string[]) => (link: LinkRef): OpenTab | undefined => (open.includes(link.key) ? tabOf(link.key) : undefined);

test('marks open links and keeps them visible below a closed folder', () => {
  const closed = FolderRows.build(entries, { isOpen: () => false, tabFor: tabFor('nixos.org/manual', 'mahjongsoul.game.yo-star.com') });
  assert.deepEqual(describe(closed), ['0:Hobbies', '1:Mahjong Soul*', '1:Nix manual*', '0:Music']);

  const nothingOpen = FolderRows.build(entries, { isOpen: () => false, tabFor: tabFor() });
  assert.deepEqual(describe(nothingOpen), ['0:Hobbies', '0:Music']);

  const opened = FolderRows.build(entries, { isOpen: (id) => id === '10', tabFor: tabFor('nixos.org/manual') });
  assert.deepEqual(describe(opened), ['0:Hobbies', '1:Mahjong Soul', '1:Nix', '2:Nix manual*', '0:Music']);
});

test('hides folders and closed links while collapsed', () => {
  assert.deepEqual(describe(FolderRows.build(entries, { isOpen: () => true, tabFor: tabFor() }, true)), []);
});

test('keeps open links visible while collapsed', () => {
  const sources: RowSources = { isOpen: () => true, tabFor: tabFor('nixos.org/manual', 'radio.example') };
  const rows = FolderRows.build(entries, sources, true);
  assert.deepEqual(describe(rows), ['1:Nix manual*', '1:Radio*']);
  assert.deepEqual(describe(rows), describe(FolderRows.build(entries, { ...sources, isOpen: (): boolean => false }).filter(isLink)));

  const atRoot = FolderTree.build([link('1', 'Top', 'https://top.example/'), folder('2', 'F', [link('3', 'In', 'https://in.example/')])], 3);
  const top = FolderRows.build(atRoot, { isOpen: () => false, tabFor: tabFor('top.example', 'in.example') }, true);
  assert.deepEqual(describe(top), ['0:Top*', '1:In*']);
});

test('a link whose tab shows another page takes the title of that page', () => {
  const login = (link: LinkRef): OpenTab | undefined => (link.id === '11' ? tabOf('id.atlassian.com/login', 'Log in') : undefined);
  const rows = FolderRows.build(entries, { isOpen: (id) => id === '10', tabFor: login });
  assert.deepEqual(describe(rows), ['0:Hobbies', '1:Log in*', '1:Nix', '0:Music']);
});

test('remembers which folders are open', () => {
  const storage = new MemoryStorage();
  const before = new OpenFolders(storage, silentLogger());
  before.load();
  assert.equal(before.has('10'), false);
  before.toggle('10');
  before.toggle('12');
  before.toggle('12');

  const restarted = new OpenFolders(storage, silentLogger());
  restarted.load();
  assert.equal(restarted.has('10'), true);
  assert.equal(restarted.has('12'), false);
});

test('keeps folder states for the session when storage fails', () => {
  const broken = {
    getItem: (): string => 'not json',
    setItem: (): void => { throw new Error('full'); },
    read: <T>(_key: string, format: StoredFormat<T>): StoredRead<T> => format.decode('not json'),
  };
  const folders = new OpenFolders(broken, silentLogger());
  folders.load();
  folders.toggle('10');
  assert.equal(folders.has('10'), true);
});

test('carries the live mark, the warning and the subtitle to the rows', () => {
  const live = {
    kind: 'folder' as const,
    id: 'live:f1',
    title: 'Pull Requests',
    depth: 0,
    live: true as const,
    warning: 'GitHub cannot be reached',
    children: [{ kind: 'link' as const, id: 'live:f1:7', title: 'Fix', url: 'https://github.com/a/b/pull/7', key: 'github.com/a/b/pull/7', depth: 1, subtitle: 'ada · a/b' }],
  };
  const closed = FolderRows.build([live], { isOpen: (): boolean => false, tabFor: (): undefined => undefined });
  assert.deepEqual(closed.map((row) => [row.kind, row.title]), [['folder', 'Pull Requests']]);
  assert.deepEqual([closed[0]?.kind === 'folder' ? closed[0].live : null, closed[0]?.kind === 'folder' ? closed[0].warning : null], [true, 'GitHub cannot be reached']);
  const open = FolderRows.build([live], { isOpen: (): boolean => true, tabFor: (): undefined => undefined });
  assert.equal(open[1]?.kind === 'link' ? open[1].subtitle : null, 'ada · a/b');
  const plain = FolderRows.build(entries, { isOpen: (): boolean => false, tabFor: (): undefined => undefined });
  assert.equal(Object.keys(plain[0] ?? {}).includes('live'), false);
});

test('opens and closes a nested folder and keeps its open links when closed', () => {
  const nested = FolderTree.build(
    [folder('10', 'Hobbies', [folder('12', 'Nix', [link('13', 'Nix manual', 'https://nixos.org/manual'), link('14', 'Nix wiki', 'https://wiki.nixos.org/'), folder('15', 'Deep', [])])])],
    3,
  );
  const open = (...ids: string[]) => (id: string): boolean => ids.includes(id);
  assert.deepEqual(describe(FolderRows.build(nested, { isOpen: open('10', '12'), tabFor: tabFor() })), ['0:Hobbies', '1:Nix', '2:Nix manual', '2:Nix wiki', '2:Deep']);
  assert.deepEqual(describe(FolderRows.build(nested, { isOpen: open('10'), tabFor: tabFor() })), ['0:Hobbies', '1:Nix']);
  assert.deepEqual(describe(FolderRows.build(nested, { isOpen: open('10'), tabFor: tabFor('wiki.nixos.org') })), ['0:Hobbies', '1:Nix', '2:Nix wiki*']);
  assert.deepEqual(describe(FolderRows.build(nested, { isOpen: open(), tabFor: tabFor('wiki.nixos.org') })), ['0:Hobbies', '1:Nix wiki*']);
});
