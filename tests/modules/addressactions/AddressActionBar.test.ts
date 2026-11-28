import { test } from 'node:test';
import assert from 'node:assert/strict';
import { immediateFrames } from '../folders/fakes.js';
import { CopyDocument, asDocument } from '../copyurl/fakes.js';
import { AddressElement, action, buttonsOf, groupsOf, idsOf, isDisabled, loadSource, watched } from './fakes.js';
import type { AddressActionShape, BarShape, BarSource } from './fakes.js';

const settle = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

interface Started {
  bar: BarShape;
  field: { change: () => void };
  actions: readonly AddressActionShape[];
  box: () => AddressElement;
  replaceBox: (next: AddressElement) => void;
}

async function started(actions: readonly AddressActionShape[] = [action('copyLink'), action('siteControls')]): Promise<Started> {
  const { AddressActionBar } = await loadSource<BarSource>('modules/addressactions/AddressActionBar');
  const document = new CopyDocument();
  const root = new AddressElement('div');
  let box = new AddressElement('div');
  const field = watched();
  const bar = new AddressActionBar({
    document: asDocument(document),
    parent: (): Element => box as unknown as Element,
    root: root as unknown as Node,
    actions,
    timing: immediateFrames,
    watch: field.watch,
  });
  bar.start();
  return {
    bar,
    field,
    actions,
    box: (): AddressElement => box,
    replaceBox: (next: AddressElement): void => {
      box = next;
    },
  };
}

test('address buttons are drawn at the right of the field', async () => {
  const { bar, box } = await started();
  const [group] = groupsOf(box());
  assert.ok(group);
  assert.equal(groupsOf(box()).length, 1);
  assert.equal(box().lastElementChild, group);
  assert.deepEqual(idsOf(box()), ['copyLink', 'siteControls']);
  assert.deepEqual(group.children.map((child) => child.tagName), ['button', 'button']);
  bar.stop();
  assert.deepEqual(buttonsOf(box()), []);
});

test('address buttons come back after a re-render', async () => {
  const { bar, field, box, replaceBox } = await started();
  box().children = [];
  field.change();
  await settle();
  assert.deepEqual(idsOf(box()), ['copyLink', 'siteControls']);
  assert.equal(groupsOf(box()).length, 1);
  const replacement = new AddressElement('div');
  replaceBox(replacement);
  field.change();
  await settle();
  assert.deepEqual(idsOf(replacement), ['copyLink', 'siteControls']);
  assert.equal(groupsOf(replacement).length, 1);
  assert.equal(replacement.lastElementChild, groupsOf(replacement)[0]);
  bar.stop();
});

test('address buttons are disabled without an address', async () => {
  const { bar, box } = await started();
  const before = buttonsOf(box());
  bar.setAddressAvailable(false);
  const disabled = buttonsOf(box());
  assert.deepEqual(disabled, before);
  assert.deepEqual(disabled.map(isDisabled), [true, true]);
  assert.deepEqual(idsOf(box()), ['copyLink', 'siteControls']);
  assert.equal(box().lastElementChild, groupsOf(box())[0]);
  bar.setAddressAvailable(true);
  assert.deepEqual(buttonsOf(box()).map(isDisabled), [false, false]);
  bar.stop();
});

test('address buttons are labelled and keyboard reachable', async () => {
  const { bar, box, actions } = await started();
  const buttons = buttonsOf(box());
  assert.equal(buttons.length, actions.length);
  buttons.forEach((button, index) => {
    const wanted = actions[index];
    assert.ok(wanted);
    assert.equal(button.tagName, 'button');
    assert.ok(wanted.label.length > 0);
    assert.equal(button.getAttribute('aria-label'), wanted.label);
    assert.equal(button.getAttribute('title'), wanted.label);
    assert.notEqual(button.getAttribute('tabindex'), '-1');
    assert.equal(button.getAttribute('type'), 'button');
    button.dispatch('click');
  });
  assert.deepEqual(actions.map((candidate) => (candidate as { runs?: number }).runs), [1, 1]);
  bar.stop();
});
