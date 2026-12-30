import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ADDRESS_EDIT_INFO_ATTRIBUTE,
  AddressEditInfoButton,
} from '../../../../src/modules/addressactions/popups/AddressEditInfoButton.js';
import { AddressIcons } from '../../../../src/modules/addressactions/AddressIcons.js';
import { PanelIcons } from '../../../../src/modules/addressactions/panel/PanelIcons.js';
import { FakeDocument, PopupElement } from './fakes.js';

const INFO_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="16" height="16" fill="none" ' +
  'stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M2.3 3h2.2M11.5 3h2.2M4.5 14.2h7"/>' +
  '<path d="M5 6.2h4.4v1.6l.9 6H5.9l.8-6H5z" fill="currentColor" stroke="none"/>' +
  '<path d="M8 1.2a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 1 0 0-3.6z" fill="currentColor" stroke="none"/></svg>';

class InfoElement extends PopupElement {
  public innerHTML = '';
}

class InfoDocument extends FakeDocument {
  public override createElement(tagName: string): InfoElement {
    return new InfoElement(tagName);
  }
}

test('the site information button draws its icon', () => {
  assert.equal(AddressIcons.info, INFO_SVG);
  assert.equal(PanelIcons.translate, AddressIcons.translate);
  const document = new InfoDocument();
  const parent = new InfoElement('div');
  let opened = 0;
  const info = new AddressEditInfoButton(
    document as unknown as Document,
    parent as unknown as Element,
    () => {
      opened += 1;
    },
  );
  info.start();
  const button = parent.children[0] as InfoElement | undefined;
  assert.ok(button);
  assert.equal(button.tagName, 'button');
  assert.equal(button.innerHTML, AddressIcons.info);
  assert.equal(button.getAttribute('type'), 'button');
  assert.equal(button.getAttribute('aria-label'), 'Site information');
  assert.equal(button.getAttribute('title'), 'Site information');
  assert.equal(button.getAttribute(ADDRESS_EDIT_INFO_ATTRIBUTE), '');
  let prevented = 0;
  button.dispatch('mousedown', { preventDefault: (): void => { prevented += 1; } });
  assert.equal(prevented, 1);
  button.dispatch('click');
  assert.equal(opened, 1);
  assert.equal(button.listeners.get('click')?.size, 1);
  info.stop();
  assert.equal(parent.children.length, 0);
  assert.equal(button.listenerCount(), 0);
});
