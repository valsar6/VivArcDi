import { test } from 'node:test';
import assert from 'node:assert/strict';
import { immediateFrames } from '../folders/fakes.js';
import { CopyDocument, asDocument } from '../copyurl/fakes.js';
import { AddressActionBar } from '../../../src/modules/addressactions/AddressActionBar.js';
import { AddressElement, action, addressFieldBoxSelector, groupsOf, matchesRightBox, watched } from './fakes.js';

function fieldOf(): { field: AddressElement; left: AddressElement; right: AddressElement } {
  const field = new AddressElement('div');
  const left = new AddressElement('div');
  const wrapper = new AddressElement('div');
  const right = new AddressElement('div');
  left.className = 'toolbar-insideinput';
  wrapper.className = 'UrlBar-UrlFieldWrapper';
  right.className = 'toolbar-insideinput';
  field.append(left, wrapper, right);
  return { field, left, right };
}

const find = (selector: string, field: AddressElement): AddressElement | null =>
  (field.children.find((child) => matchesRightBox(selector, child)) as AddressElement | undefined) ?? null;

test('address field box selector does not use last-child', () => {
  const selector = addressFieldBoxSelector();
  assert.ok(!selector.includes(':last-child'));
  assert.ok(selector.includes('> .toolbar-insideinput:not(:first-child)'));
});

test('address actions keep their parent while the panel info button is in the field', async () => {
  const selector = addressFieldBoxSelector();
  const { field, left, right } = fieldOf();
  assert.equal(find(selector, field), right);
  const info = new AddressElement('button');
  field.append(info);
  assert.equal(find(selector, field), right);
  assert.notEqual(find(selector, field), left);
  assert.notEqual(find(selector, field), info);
  assert.throws(() => matchesRightBox(`${selector}:last-child`, right));
  const change = watched();
  const bar = new AddressActionBar({
    document: asDocument(new CopyDocument()),
    parent: (): Element | null => find(selector, field) as unknown as Element | null,
    root: new AddressElement('div') as unknown as Node,
    actions: [action('copyLink'), action('siteControls')],
    timing: immediateFrames,
    watch: change.watch,
  });
  bar.start();
  assert.equal(groupsOf(right).length, 1);
  bar.stop();
});
