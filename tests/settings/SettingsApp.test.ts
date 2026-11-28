import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DomDocument, DomNode, asElement } from '../core/dom.js';
import { SilentSink } from '../loader/fakes.js';
import { Logger } from '../../src/core/support/Logger.js';
import { SettingsApp } from '../../src/settings/SettingsApp.js';
import { SettingsRegistry } from '../../src/settings/SettingsRegistry.js';
import type { SettingsSection } from '../../src/settings/SettingsSection.js';
import type { SettingsServices } from '../../src/settings/SettingsServices.js';

interface Setup {
  nav: DomNode;
  main: DomNode;
  sink: SilentSink;
  registry: SettingsRegistry;
  app: SettingsApp;
}

function section(id: string, title: string): SettingsSection {
  return {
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
    id,
    title: 'Broken',
    description: 'Never drawn',
    render: (): void => {
      throw new Error('boom');
    },
  };
}

function setUp(): Setup {
  const document = new DomDocument();
  const nav = new DomNode('nav', document);
  const main = new DomNode('main', document);
  const sink = new SilentSink();
  const logger = new Logger('VivArcDi', sink);
  const registry = new SettingsRegistry(logger.child('registry'));
  const services = { logger } as unknown as SettingsServices;
  const app = new SettingsApp(asElement(nav), asElement(main), registry, services);
  return { nav, main, sink, registry, app };
}

const navTitles = (nav: DomNode): string[] => nav.children.map((link) => link.textContent);

const contentIds = (main: DomNode): Array<string | null> => main.children.map((child) => child.getAttribute('id'));

test('lists the registered sections in order', () => {
  const { nav, main, registry, app } = setUp();
  registry.register(section('tab-bar', 'Tab bar'));
  registry.register(section('themes', 'Themes'));
  registry.register(section('features', 'Features'));
  app.start();
  assert.deepEqual(navTitles(nav), ['Tab bar', 'Themes', 'Features']);
  assert.deepEqual(contentIds(main), ['tab-bar', 'themes', 'features']);
  assert.deepEqual(nav.children.map((link) => link.getAttribute('href')), ['#tab-bar', '#themes', '#features']);
});

test('shows a section registered by a module', () => {
  const { nav, main, registry, app } = setUp();
  registry.register(section('themes', 'Themes'));
  registry.register(section('module-extra', 'Extra'));
  app.start();
  assert.deepEqual(navTitles(nav), ['Themes', 'Extra']);
  const extra = main.children[1];
  assert.equal(extra?.getAttribute('id'), 'module-extra');
  assert.deepEqual(extra?.descendants().map((node) => node.textContent).filter((text) => text !== ''), ['Extra', 'About Extra', 'Body of module-extra']);
});

test('keeps the other sections when one fails', () => {
  const { nav, main, sink, registry, app } = setUp();
  registry.register(section('themes', 'Themes'));
  registry.register(failing('broken'));
  registry.register(section('features', 'Features'));
  app.start();
  assert.deepEqual(navTitles(nav), ['Themes', 'Features']);
  assert.deepEqual(contentIds(main), ['themes', 'features']);
  const errors = sink.lines.filter((line) => line[0] === 'error');
  assert.equal(errors.length, 1);
  assert.equal(errors[0]?.[1], '[VivArcDi:settings]');
  assert.equal(errors[0]?.[2], 'section "broken" failed');
});
