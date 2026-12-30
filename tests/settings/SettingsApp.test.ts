import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DomDocument, DomNode, asDocument, asElement } from '../core/dom.js';
import { SilentSink } from '../loader/fakes.js';
import { Logger } from '../../src/core/support/Logger.js';
import { SettingsApp } from '../../src/settings/SettingsApp.js';
import { SettingsRegistry } from '../../src/settings/SettingsRegistry.js';
import type { SettingsSection } from '../../src/settings/SettingsSection.js';
import type { SettingsServices } from '../../src/settings/SettingsServices.js';
import { SettingsTabs } from '../../src/settings/SettingsTabs.js';
import type { TabId } from '../../src/settings/SettingsTabs.js';
import { ArcImportSection } from '../../src/settings/sections/ArcImportSection.js';
import { FeaturesSection } from '../../src/settings/sections/FeaturesSection.js';
import { IconSection } from '../../src/settings/sections/IconSection.js';
import { ThemesSection } from '../../src/settings/sections/ThemesSection.js';
import { TroubleshootingSection } from '../../src/settings/sections/TroubleshootingSection.js';
import { WavesSection } from '../../src/settings/sections/WavesSection.js';
import { WebsiteAppearanceSection } from '../../src/settings/sections/WebsiteAppearanceSection.js';
import { WorkspaceIconOption } from '../../src/settings/sections/WorkspaceIconOption.js';
import { FakeAddress, settle } from './support.js';

interface Setup {
  nav: DomNode;
  main: DomNode;
  sink: SilentSink;
  registry: SettingsRegistry;
  address: FakeAddress;
  start: () => void;
}

function section(id: string, title: string, tab?: TabId): SettingsSection {
  return {
    ...(tab === undefined ? {} : { tab }),
    id,
    title,
    description: `About ${title}`,
    render: (host): void => {
      const body = host.ownerDocument.createElement('p');
      body.textContent = `Body of ${id}`;
      host.append(body);
    },
  };
}

function failing(id: string): SettingsSection {
  return {
    tab: 'look',
    id,
    title: 'Broken',
    description: 'Never drawn',
    render: (): void => {
      throw new Error('boom');
    },
  };
}

function setUp(id = ''): Setup {
  const document = new DomDocument();
  const nav = new DomNode('div', document);
  const main = new DomNode('main', document);
  const sink = new SilentSink();
  const logger = new Logger('VivArcDi', sink);
  const registry = new SettingsRegistry(logger.child('registry'));
  const services = { logger } as unknown as SettingsServices;
  const address = new FakeAddress(id);
  const start = (): void => {
    const tabs = new SettingsTabs(asElement(nav), asElement(main), address);
    new SettingsApp(asDocument(document), tabs, registry, services).start();
    tabs.start();
  };
  return { nav, main, sink, registry, address, start };
}

function fourTabs(id = ''): Setup {
  const setup = setUp(id);
  setup.registry.register(section('themes', 'Theme', 'look'));
  setup.registry.register(section('icon', 'App icon', 'look'));
  setup.registry.register(section('features', 'Features', 'features'));
  setup.registry.register(section('import-from-arc', 'Import from Arc', 'import'));
  setup.registry.register(section('troubleshooting', 'Troubleshooting', 'help'));
  return setup;
}

const NAMES = ['Look', 'Features', 'Import from Arc', 'Help'];
const sectionsOf = (panel: DomNode | undefined): Array<string | null> => panel?.children.map((child) => child.getAttribute('id')) ?? [];
const contentIds = (main: DomNode): Array<string | null> => main.children.flatMap(sectionsOf);
const openTabs = (nav: DomNode): string[] => nav.children.filter((tab) => tab.getAttribute('aria-selected') === 'true').map((tab) => tab.textContent);
const openPanels = (main: DomNode): Array<string | null> => main.children.filter((panel) => !panel.hasAttribute('hidden')).map((panel) => panel.getAttribute('id'));

test('opens the settings on the look tab', () => {
  const { nav, main, address, start } = fourTabs();
  start();
  assert.deepEqual(nav.children.map((tab) => tab.textContent), NAMES);
  assert.ok(nav.children.every((tab) => tab.tagName === 'BUTTON' && tab.getAttribute('role') === 'tab'));
  assert.deepEqual(openTabs(nav), ['Look']);
  assert.deepEqual(openPanels(main), ['settings-panel-look']);
  assert.deepEqual(main.children.map((panel) => panel.getAttribute('aria-labelledby')), nav.children.map((tab) => tab.getAttribute('id')));
  assert.deepEqual(nav.children.map((tab) => tab.getAttribute('aria-controls')), main.children.map((panel) => panel.getAttribute('id')));
  assert.equal(address.id, '', 'opening the page leaves its address alone');
});

test('keeps every section in one tab', () => {
  const { main, registry, start } = setUp();
  registry.register(section('module-extra', 'Extra'));
  registry.register(section('themes', 'Theme', 'look'));
  registry.register(section('features', 'Features', 'features'));
  registry.register(section('icon', 'App icon', 'look'));
  registry.register(section('troubleshooting', 'Troubleshooting', 'help'));
  start();
  assert.deepEqual(main.children.map(sectionsOf), [['themes', 'icon'], ['features', 'module-extra'], [], ['troubleshooting']]);
});

test('every section of the page names its tab', () => {
  const caller = null as never;
  const sections: Array<[SettingsSection, TabId]> = [
    [new ThemesSection(), 'look'],
    [new WavesSection(caller), 'look'],
    [new WorkspaceIconOption(caller), 'look'],
    [new WebsiteAppearanceSection(null), 'look'],
    [new IconSection(caller), 'look'],
    [new FeaturesSection(caller), 'features'],
    [new ArcImportSection(null, ''), 'import'],
    [new TroubleshootingSection(caller), 'help'],
  ];
  sections.forEach(([known, tab]) => assert.equal(known.tab, tab, known.id));
});

test('opens the tab of the section in the address', () => {
  const { nav, main, address, start } = fourTabs('features');
  start();
  assert.deepEqual(openTabs(nav), ['Features']);

  address.id = 'icon';
  address.change();
  assert.deepEqual(openTabs(nav), ['Look']);
  assert.deepEqual(openPanels(main), ['settings-panel-look']);
  const icon = main.descendants().find((node) => node.getAttribute('id') === 'icon');
  assert.equal(icon?.scrolled.length, 1, 'a section below the first one is brought into view');

  address.id = 'no-such-section';
  address.change();
  assert.deepEqual(openTabs(nav), ['Look']);

  nav.children[3]?.click();
  assert.deepEqual(openTabs(nav), ['Help']);
  assert.equal(address.id, 'troubleshooting');
});

test('tells when a tab is opened, so that the search is cleared', () => {
  const { nav, main, address } = setUp();
  const tabs = new SettingsTabs(asElement(nav), asElement(main), address);
  let opened = 0;
  tabs.start(() => (opened += 1));
  assert.equal(opened, 0, 'the first tab opens with the page');
  nav.children[1]?.click();
  address.change();
  assert.equal(opened, 2);
});

test('moves between the settings tabs with the keyboard', () => {
  const { nav, main, start } = fourTabs();
  start();
  let prevented = 0;
  const press = (key: string): string[] => {
    nav.children.find((tab) => tab.getAttribute('tabindex') === '0')?.bubble({ type: 'keydown', key, preventDefault: () => (prevented += 1) } as unknown as Event);
    return openTabs(nav);
  };
  const steps: Array<[string, string]> = [['ArrowRight', 'Features'], ['ArrowRight', 'Import from Arc'], ['ArrowLeft', 'Features'], ['End', 'Help'], ['ArrowRight', 'Look'], ['ArrowLeft', 'Help'], ['Home', 'Look']];
  for (const [key, name] of steps) {
    assert.deepEqual(press(key), [name], key);
    assert.deepEqual(nav.children.filter((tab) => tab.getAttribute('tabindex') === '0').map((tab) => tab.textContent), [name], 'the list has one stop');
    assert.equal(nav.children[NAMES.indexOf(name)]?.focused, true);
    assert.deepEqual(openPanels(main), [main.children[NAMES.indexOf(name)]?.getAttribute('id')]);
  }
  assert.equal(prevented, steps.length);
  assert.deepEqual(press('a'), ['Look']);
  assert.equal(prevented, steps.length, 'the other keys keep their use');
});

test('shows a section registered by a module', () => {
  const { main, registry, start } = setUp();
  registry.register(section('themes', 'Theme', 'look'));
  registry.register(section('module-extra', 'Extra'));
  start();
  const extra = main.children[1]?.children[0];
  assert.equal(extra?.getAttribute('id'), 'module-extra');
  assert.deepEqual(extra?.descendants().map((node) => node.textContent).filter((text) => text !== ''), ['Extra', 'About Extra', 'Body of module-extra']);
});

test('keeps the other sections when one fails', () => {
  const { main, sink, registry, start } = setUp();
  registry.register(section('themes', 'Theme', 'look'));
  registry.register(failing('broken'));
  registry.register(section('features', 'Features', 'features'));
  start();
  assert.deepEqual(contentIds(main), ['themes', 'features']);
  const errors = sink.lines.filter((line) => line[0] === 'error');
  assert.equal(errors.length, 1);
  assert.equal(errors[0]?.[1], '[VivArcDi:settings]');
  assert.equal(errors[0]?.[2], 'section "broken" failed');
});

test('keeps the place of a section that waits for the window', async () => {
  const cases: Array<[SettingsSection | null, string[]]> = [[section('tab-bar', 'Tab bar', 'look'), ['themes', 'tab-bar', 'icon']], [failing('broken'), ['themes', 'icon']], [null, ['themes', 'icon']]];
  for (const [arrived, expected] of cases) {
    const { main, registry, start } = setUp();
    registry.register(section('themes', 'Theme', 'look'));
    registry.expect({ tab: 'look', arrives: Promise.resolve(arrived) });
    registry.register(section('icon', 'App icon', 'look'));
    start();
    assert.deepEqual(contentIds(main), ['themes', null, 'icon'], 'the page is drawn before the window answers');
    await settle();
    assert.deepEqual(contentIds(main), expected);
  }
});
