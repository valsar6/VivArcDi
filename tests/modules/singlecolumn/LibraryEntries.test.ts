import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { SettingsLibraryEntry } from '../../../src/modules/settingspage/SettingsLibraryEntry.js';
import { ArchiveLibraryItem } from '../../../src/modules/today/ArchiveLibraryItem.js';
import { LibraryEntries, MENU_ITEM_ATTRIBUTE } from '../../../src/shared/library/LibraryEntries.js';
import { asDocument } from '../../core/dom.js';
import { itemOf, itemsOf, libraryButton, MenuDocument, recordingLogger, startColumn, withObserver } from './fakes.js';

let restore = (): void => undefined;

beforeEach(() => {
  restore = withObserver();
});

afterEach(() => restore());

const PANELS = ['PanelBookmarks', 'PanelDownloads', 'PanelHistory', 'PanelNotes', 'PanelReadingList', 'PanelWindow'];

const withBar = (): MenuDocument => {
  const document = new MenuDocument();
  PANELS.forEach((name) => document.panelButton(name, name, 'svg'));
  return document;
};

test('library opens the archive and the settings', () => {
  const document = withBar();
  const browserDocument = asDocument(document);
  const opened: string[] = [];
  const library = LibraryEntries.of(browserDocument);
  library.add(new ArchiveLibraryItem(browserDocument, (): void => void opened.push('archive')));
  library.add(new SettingsLibraryEntry({
    document: browserDocument,
    opener: { open: (): Promise<void> => { opened.push('settings'); return Promise.resolve(); } },
    logger: recordingLogger([]),
    waves: (): undefined => undefined,
  }));
  const module = startColumn(document);
  libraryButton(document).click();
  const ids = itemsOf(document.menu()).map((item) => item.getAttribute(MENU_ITEM_ATTRIBUTE));
  assert.equal(ids[0], 'archive');
  assert.equal(ids.at(-1), 'settings');
  itemOf(document, 'archive').click();
  assert.equal(document.menu(), undefined);
  assert.deepEqual(opened, ['archive']);
  libraryButton(document).click();
  const settings = itemOf(document, 'settings');
  assert.equal(settings.getAttribute('role'), 'menuitem');
  assert.equal(settings.children.at(-1)?.textContent, 'VivArcDi Settings');
  settings.click();
  assert.equal(document.menu(), undefined);
  assert.deepEqual(opened, ['archive', 'settings']);
  module.stop();
});
