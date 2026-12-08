import { test } from 'node:test';
import assert from 'node:assert/strict';
import { immediateFrames } from '../folders/fakes.js';
import { CopyDocument, asDocument } from '../copyurl/fakes.js';
import { AddressActionBar } from '../../../src/modules/addressactions/AddressActionBar.js';
import type { AddressAction } from '../../../src/modules/addressactions/AddressAction.js';
import { AddressElement, action, addressFieldBoxSelector, buttonsOf, groupsOf, idsOf, isDisabled, matchesRightBox, watched } from './fakes.js';

const settle = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

interface Started {
  bar: AddressActionBar;
  field: { change: () => void };
  actions: readonly AddressAction[];
  box: () => AddressElement;
  replaceBox: (next: AddressElement) => void;
}

function started(actions: readonly AddressAction[] = [action('copyLink'), action('siteControls')]): Started {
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

test('address buttons are drawn at the right of the field', () => {
  const { bar, box } = started();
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
  const { bar, field, box, replaceBox } = started();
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

test('address buttons are disabled without an address', () => {
  const { bar, box } = started();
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

test('address buttons are labelled and keyboard reachable', () => {
  const { bar, box, actions } = started();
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

test('address buttons do not take focus on a mouse press', () => {
  const { bar, box } = started();
  const buttons = buttonsOf(box());
  assert.equal(buttons.length, 2);
  buttons.forEach((button) => {
    let prevented = 0;
    button.dispatch('mousedown', { cancelable: true, preventDefault: (): void => void (prevented += 1) });
    assert.equal(prevented, 1);
  });
  bar.stop();
});

test('address buttons still run their action after a mouse press and from the keyboard', () => {
  const { bar, box, actions } = started();
  const runs = (): unknown[] => actions.map((candidate) => (candidate as { runs?: number }).runs);
  const [first, second] = buttonsOf(box());
  assert.ok(first);
  assert.ok(second);
  first.dispatch('mousedown', { cancelable: true });
  first.dispatch('mouseup');
  first.dispatch('click');
  assert.deepEqual(runs(), [1, 0]);
  second.dispatch('click');
  assert.deepEqual(runs(), [1, 1]);
  bar.stop();
});

test('address buttons tell a keyboard activation from a pointer one', () => {
  const heard: Array<boolean | undefined> = [];
  const listening: AddressAction = {
    ...action('siteControls'),
    run: (_anchor, byKeyboard): void => void heard.push(byKeyboard),
  };
  const { bar, box } = started([listening]);
  const [button] = buttonsOf(box());
  assert.ok(button);
  button.dispatch('click', { detail: 0 });
  button.dispatch('click', { detail: 1 });
  assert.deepEqual(heard, [true, false]);
  bar.stop();
});

test('address actions group stays in the dom while the address panel is open', async () => {
  const selector = addressFieldBoxSelector();
  const field = new AddressElement('div');
  const left = new AddressElement('div');
  const right = new AddressElement('div');
  left.className = 'toolbar-insideinput';
  right.className = 'toolbar-insideinput';
  field.append(left, new AddressElement('div'), right);
  const find = (): Element | null =>
    (field.children.find((child) => matchesRightBox(selector, child)) ?? null) as unknown as Element | null;
  const change = watched();
  const bar = new AddressActionBar({
    document: asDocument(new CopyDocument()),
    parent: find,
    root: new AddressElement('div') as unknown as Node,
    actions: [action('copyLink'), action('siteControls')],
    timing: immediateFrames,
    watch: change.watch,
  });
  bar.start();
  const [group] = groupsOf(right);
  assert.ok(group);
  field.append(new AddressElement('button'));
  change.change();
  await settle();
  assert.equal(groupsOf(right).length, 1);
  assert.equal(groupsOf(right)[0], group);
  assert.equal(group.parent, right);
  bar.stop();
});

test('address bar keeps the button of an action that did not change', () => {
  const [copy, site] = [action('copyLink'), action('siteControls')];
  const { bar, box } = started([copy, site]);
  const [copyButton, siteButton] = buttonsOf(box());
  const extension: AddressAction = { ...action('copyLink'), id: 'extensionShortcut', label: 'Extension' };
  bar.replaceActions([extension, copy, site]);
  assert.deepEqual(idsOf(box()), ['extensionShortcut', 'copyLink', 'siteControls']);
  assert.equal(buttonsOf(box())[1], copyButton);
  assert.equal(buttonsOf(box())[2], siteButton);
  const renamed = { ...extension, label: 'Renamed' };
  assert.equal(bar.shows([renamed, copy, site]), false);
  const [extensionButton] = buttonsOf(box());
  bar.replaceActions([renamed, site]);
  assert.deepEqual(idsOf(box()), ['extensionShortcut', 'siteControls']);
  assert.notEqual(buttonsOf(box())[0], extensionButton);
  assert.equal(buttonsOf(box())[1], siteButton);
  bar.stop();
});
