import { test } from 'node:test';
import assert from 'node:assert/strict';
import { panelButton } from '../../../../src/modules/addressactions/panel/PanelMenu.js';
import { PANEL_TEXTS } from '../../../../src/modules/addressactions/panel/PanelTexts.js';
import { SiteControlsPanel } from '../../../../src/modules/addressactions/panel/SiteControlsPanel.js';
import type { PanelHost } from '../../../../src/modules/addressactions/panel/SiteControlsPanel.js';
import { asNode, FakeSection, handle, PanelDocument, PanelNode } from './fakes.js';

interface Built {
  document: PanelDocument;
  panel: SiteControlsPanel;
  root: PanelNode;
  sections: Record<'pageActions' | 'extensions' | 'siteSettings' | 'footer', FakeSection>;
  reads: () => number;
  closes: () => number;
  anchor: PanelNode;
}

type Draw = (host: PanelHost, slot: PanelNode, section: FakeSection) => void;

function control(attribute: string, value: string, label: string): Draw {
  return (host: PanelHost, slot: PanelNode, section: FakeSection): void => {
    const button = panelButton(host.document, label, () => section.activated.push(value));
    button.setAttribute(attribute, value);
    slot.append(asNode(button));
  };
}

function tiles(host: PanelHost, slot: PanelNode, section: FakeSection): void {
  ['a', 'b', 'c', 'd', 'e'].forEach((id) => {
    control('data-vivarcdi-extension-tile', id, id)(host, slot, section);
  });
  control('data-vivarcdi-extension-add', '', PANEL_TEXTS.addExtensions)(host, slot, section);
}

function built(withExtensions = true): Built {
  const document = new PanelDocument();
  const anchor = new PanelNode('button', document);
  const sections = {
    pageActions: new FakeSection(control('data-vivarcdi-page-action', 'share', PANEL_TEXTS.share)),
    extensions: new FakeSection(tiles),
    siteSettings: new FakeSection(control('data-vivarcdi-setting', 'sound', PANEL_TEXTS.sound)),
    footer: new FakeSection(control('data-vivarcdi-more', '', PANEL_TEXTS.more)),
  };
  let reads = 0;
  let closes = 0;
  const panel = new SiteControlsPanel({
    document: document.handle(),
    anchor: handle(anchor),
    close: (): void => void (closes += 1),
    activeTab: async (): Promise<chrome.tabs.Tab> => {
      reads += 1;
      return { id: 7 } as chrome.tabs.Tab;
    },
    sections: {
      pageActions: sections.pageActions.factory,
      extensions: withExtensions ? sections.extensions.factory : null,
      siteSettings: sections.siteSettings.factory,
      footer: sections.footer.factory,
    },
  });
  panel.start();
  return { document, panel, root: asNode(panel.element), sections, reads: (): number => reads, closes: (): number => closes, anchor };
}

const sectionIds = (root: PanelNode): Array<string | null> =>
  root.children.map((child) => child.getAttribute('data-vivarcdi-section'));

test('site controls panel shows its four sections in order', () => {
  const { root, sections } = built();
  assert.equal(root.getAttribute('data-vivarcdi-site-controls'), '');
  assert.equal(root.getAttribute('role'), 'dialog');
  assert.equal(root.getAttribute('aria-label'), 'Site controls');
  assert.deepEqual(sectionIds(root), ['page-actions', 'extensions', 'site-settings', 'footer']);
  assert.ok(root.children.every((child) => child.tagName === 'section'));
  assert.deepEqual(
    root.querySelectorAll('h2').map((heading) => heading.textContent),
    ['Extensions', 'Site settings'],
  );
  assert.equal(sections.extensions.slot?.children[0]?.tagName, 'h2');
  assert.equal(sections.footer.slot, root.children[3]);
});

test('site controls panel is operable by keyboard', () => {
  const { document, panel, root, sections } = built();
  const controls = root.querySelectorAll('button');
  assert.equal(controls.length, 9);
  controls.forEach((button) => {
    assert.equal(button.getAttribute('type'), 'button');
    assert.ok(button.getAttribute('aria-label'));
    assert.equal(button.hasAttribute('tabindex'), false);
  });
  panel.focusFirst();
  assert.equal(document.activeElement?.getAttribute('data-vivarcdi-page-action'), 'share');
  const tile = (id: string): PanelNode => asNode(handle(root).querySelector(`[data-vivarcdi-extension-tile="${id}"]`));
  tile('a').focus();
  tile('a').fire('keydown', { key: 'ArrowRight' });
  assert.equal(document.activeElement, tile('b'));
  tile('b').fire('keydown', { key: 'ArrowDown' });
  assert.equal(document.activeElement?.hasAttribute('data-vivarcdi-extension-add'), true);
  document.activeElement.click();
  assert.deepEqual(sections.extensions.activated, ['']);
});

test('site controls panel takes the focus itself, outside the tab order', () => {
  const { document, panel, root } = built();
  panel.focusPanel();
  assert.equal(document.activeElement, root);
  assert.equal(root.getAttribute('tabindex'), '-1');
});

test('site controls panel leaves out the extensions without their factory', () => {
  const { root, sections } = built(false);
  assert.deepEqual(sectionIds(root), ['page-actions', 'site-settings', 'footer']);
  assert.equal(sections.extensions.host, null);
});

test('site controls panel gives every section the button, the menu, the close and one tab read', async () => {
  const { sections, reads, closes, anchor } = built();
  const hosts = Object.values(sections).map((section) => section.host);
  const [first] = hosts;
  assert.ok(first);
  assert.ok(hosts.every((host) => host === first));
  assert.equal(first.anchor, handle(anchor));
  assert.equal(reads(), 0);
  assert.deepEqual(await Promise.all([first.tab(), first.tab()]), [{ id: 7 }, { id: 7 }]);
  assert.equal(reads(), 1);
  first.close();
  assert.equal(closes(), 1);
});

test('site controls panel stops its sections, its menu and its arrow keys', () => {
  const { panel, root, sections } = built();
  const host = sections.footer.host;
  const slot = sections.footer.slot;
  assert.ok(host && slot);
  host.menu.show({ kind: 'more', opener: handle(slot), within: handle(slot), items: [] });
  panel.stop();
  assert.deepEqual(
    Object.values(sections).map((section) => section.stops),
    [1, 1, 1, 1],
  );
  assert.equal(root.querySelector('[data-vivarcdi-panel-menu]'), null);
  assert.equal(sections.extensions.slot?.listenerCount(), 0);
});
