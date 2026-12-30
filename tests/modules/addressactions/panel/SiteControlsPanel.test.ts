import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { PanelMenuItem } from '../../../../src/modules/addressactions/panel/PanelMenu.js';
import { panelButton } from '../../../../src/modules/addressactions/panel/PanelMenu.js';
import { showPanelReason } from '../../../../src/modules/addressactions/panel/PanelReason.js';
import { PANEL_FAILURES, PANEL_REASONS, PANEL_TEXTS } from '../../../../src/modules/addressactions/panel/PanelTexts.js';
import { SiteControlsPanel } from '../../../../src/modules/addressactions/panel/SiteControlsPanel.js';
import type { PanelHost } from '../../../../src/modules/addressactions/panel/SiteControlsPanel.js';
import { asNode, FakeSection, handle, PanelDocument, PanelNode } from './fakes.js';

interface Built {
  document: PanelDocument;
  panel: SiteControlsPanel;
  root: PanelNode;
  sections: Record<'site' | 'pageActions' | 'extensions' | 'siteSettings' | 'footer', FakeSection>;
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
  control('data-vivarcdi-extension-manage', '', PANEL_TEXTS.manage)(host, slot, section);
  ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].forEach((id) => {
    control('data-vivarcdi-extension-tile', id, id)(host, slot, section);
  });
}

function built(withExtensions = true): Built {
  const document = new PanelDocument();
  const anchor = new PanelNode('button', document);
  const sections = {
    site: new FakeSection(),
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
      site: sections.site.factory,
      pageActions: sections.pageActions.factory,
      extensions: withExtensions ? sections.extensions.factory : null,
      siteSettings: sections.siteSettings.factory,
      footer: sections.footer.factory,
    },
  });
  panel.start();
  return {
    document,
    panel,
    root: asNode(panel.element),
    sections,
    reads: (): number => reads,
    closes: (): number => closes,
    anchor,
  };
}

const sectionNodes = (root: PanelNode): PanelNode[] =>
  (root.children as PanelNode[]).filter((child) => child.tagName === 'section');

const sectionIds = (root: PanelNode): Array<string | null> =>
  sectionNodes(root).map((child) => child.getAttribute('data-vivarcdi-section'));

test('site controls panel shows its five sections in order', () => {
  const { root, sections } = built();
  assert.equal(root.getAttribute('data-vivarcdi-site-controls'), '');
  assert.equal(root.getAttribute('role'), 'dialog');
  assert.equal(root.getAttribute('aria-label'), 'Site controls');
  assert.deepEqual(sectionIds(root), ['site', 'page-actions', 'extensions', 'site-settings', 'footer']);
  assert.deepEqual(
    root.querySelectorAll('h2').map((heading) => heading.textContent),
    ['Extensions', 'Site settings'],
  );
  assert.equal(sections.extensions.slot?.children[0]?.tagName, 'h2');
  assert.equal(sections.footer.slot, sectionNodes(root)[4]);
});

test('site controls panel is operable by keyboard', () => {
  const { document, panel, root, sections } = built();
  const controls = root.querySelectorAll('button');
  assert.equal(controls.length, 12);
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
  assert.equal(document.activeElement, tile('h'));
  document.activeElement?.click();
  assert.deepEqual(sections.extensions.activated, ['h']);
});

test('site controls panel takes the focus itself, outside the tab order', () => {
  const { document, panel, root } = built();
  panel.focusPanel();
  assert.equal(document.activeElement, root);
  assert.equal(root.getAttribute('tabindex'), '-1');
});

test('site controls panel leaves out the extensions without their factory', () => {
  const { root, sections } = built(false);
  assert.deepEqual(sectionIds(root), ['site', 'page-actions', 'site-settings', 'footer']);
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
    [1, 1, 1, 1, 1],
  );
  assert.equal(root.querySelector('[data-vivarcdi-panel-menu]'), null);
  assert.equal(sections.extensions.slot?.listenerCount(), 0);
});

test('a failed action is told in the panel', () => {
  const { root, sections } = built();
  const host = sections.footer.host;
  assert.ok(host);
  const line = asNode(handle(root).querySelector('[data-vivarcdi-status]'));
  assert.equal(line.getAttribute('role'), 'status');
  assert.equal(line.textContent, '');
  const children = root.children as PanelNode[];
  assert.equal(children.indexOf(line), children.indexOf(sectionNodes(root)[4] as PanelNode) - 1);
  host.status.say(PANEL_FAILURES.share);
  assert.equal(line.textContent, PANEL_FAILURES.share);
  host.status.clear();
  assert.equal(line.textContent, '');
});

test('a disabled control shows its reason', () => {
  const { sections } = built();
  const host = sections.footer.host;
  const slot = sections.footer.slot;
  assert.ok(host && slot);
  const item = (id: string): PanelMenuItem => ({
    id,
    label: id,
    run: (): void => undefined,
    disabledReason: PANEL_REASONS.noOrigin,
  });
  host.menu.show({ kind: 'more', opener: handle(slot), within: handle(slot), items: [item('a')] });
  const button = asNode(handle(slot).querySelector('[data-vivarcdi-item="a"]'));
  const line = asNode(handle(button).querySelector('[data-vivarcdi-reason]'));
  assert.equal(line.textContent, PANEL_REASONS.noOrigin);
  assert.equal(button.getAttribute('aria-describedby'), line.getAttribute('id'));
  assert.equal(button.getAttribute('title'), PANEL_REASONS.noOrigin);

  const [first, second] = [slot, slot].map(() => host.document.createElement('button'));
  assert.ok(first && second);
  showPanelReason(first, PANEL_REASONS.noApi, handle(slot));
  showPanelReason(second, PANEL_REASONS.noApi, handle(slot));
  assert.equal(first.getAttribute('aria-describedby'), second.getAttribute('aria-describedby'));
  assert.equal(handle(slot).querySelectorAll('[data-vivarcdi-reason]').length, 2);
});

test('escape closes the menu of the panel, or asks its sections', () => {
  const { document, panel, root, sections } = built();
  const host = sections.footer.host;
  const slot = sections.footer.slot;
  assert.ok(host && slot);
  assert.equal(panel.dismissInner(), false);
  const opener = asNode(handle(root).querySelector('[data-vivarcdi-more]'));
  host.menu.show({ kind: 'more', opener: handle(opener), within: handle(slot), items: [] });
  assert.equal(panel.dismissInner(), true);
  assert.equal(root.querySelector('[data-vivarcdi-panel-menu]'), null);
  assert.equal(document.activeElement, opener);
  let dismissed = 0;
  Object.assign(sections.pageActions, { dismissInner: (): boolean => (dismissed += 1) === 1 });
  assert.equal(panel.dismissInner(), true);
  assert.equal(panel.dismissInner(), false);
});
