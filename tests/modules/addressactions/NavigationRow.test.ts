import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NavigationRow } from '../../../src/modules/addressactions/NavigationRow.js';

const row = (names: string[]): HTMLElement =>
  ({
    querySelectorAll: (selector: string): unknown[] =>
      selector === '[data-name]' ? names.map((name) => ({ getAttribute: (): string => name })) : [],
  }) as unknown as HTMLElement;

const documentOf = (rows: HTMLElement[], asked: string[] = []): Document =>
  ({
    querySelectorAll: (selector: string): HTMLElement[] => {
      asked.push(selector);
      return rows;
    },
  }) as unknown as Document;

const NESTED = '.tabbar-nested-buttons';

test('the navigation row is the one that holds Back, Forward and Reload', () => {
  const tabs = row(['WorkspaceButton', 'TabButton']);
  const navigation = row(['Back', 'Forward', 'Reload']);
  const asked: string[] = [];
  assert.equal(NavigationRow.find(documentOf([tabs, navigation], asked), NESTED), navigation);
  assert.deepEqual(asked, [NESTED]);
});

test('other buttons under the same class are not the navigation row', () => {
  assert.equal(NavigationRow.find(documentOf([row(['WorkspaceButton', 'TabButton'])]), NESTED), null);
  assert.equal(NavigationRow.find(documentOf([row(['Back', 'Forward'])]), NESTED), null);
  assert.equal(NavigationRow.find(documentOf([]), NESTED), null);
});
