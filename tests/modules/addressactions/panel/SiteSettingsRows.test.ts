import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PanelIcons } from '../../../../src/modules/addressactions/panel/PanelIcons.js';
import {
  BLOCKING_VALUES,
  PANEL_FAILURES,
  PANEL_LOGS,
  PANEL_REASONS,
  PANEL_TEXTS,
  PERMISSION_VALUES,
} from '../../../../src/modules/addressactions/panel/PanelTexts.js';
import { SiteSettingsRows } from '../../../../src/modules/addressactions/panel/SiteSettingsRows.js';
import { found, PAGE_URL, settle, startSection, TAB_ID } from './settingsFakes.js';
import type { SectionOptions, SectionSetup } from './settingsFakes.js';
import type { PanelNode } from './fakes.js';

const ORIGIN = 'https://example.com:443';
const IDS = ['javascript', 'popups', 'sound', 'blocking'] as const;

type Id = (typeof IDS)[number];
const PERMISSION_IDS = ['javascript', 'popups', 'sound'] as const;

const start = (options: SectionOptions = {}): SectionSetup =>
  startSection((host, parts) => new SiteSettingsRows(host, parts), options);

async function filled(options: SectionOptions = {}): Promise<SectionSetup> {
  const setup = start(options);
  await settle();
  return setup;
}

const row = ({ slot }: SectionSetup, id: Id): PanelNode => found(slot, `[data-vivarcdi-setting="${id}"]`);

const value = (setup: SectionSetup, id: Id): string =>
  found(row(setup, id), '[data-vivarcdi-setting-value]').textContent;

const level = (setup: SectionSetup, name: string): PanelNode =>
  found(row(setup, 'blocking'), `button[data-vivarcdi-level="${name}"]`);

const pressed = (setup: SectionSetup): Array<string | null> =>
  row(setup, 'blocking')
    .querySelectorAll('button[data-vivarcdi-level]')
    .filter((node) => node.getAttribute('aria-pressed') === 'true')
    .map((node) => node.getAttribute('data-vivarcdi-level'));

const reset = ({ slot }: SectionSetup): PanelNode => found(slot, 'button[data-vivarcdi-reset]');

const band = ({ slot }: SectionSetup): PanelNode | null => slot.querySelector('[data-vivarcdi-reload-band]');

async function click(setup: SectionSetup, id: (typeof PERMISSION_IDS)[number]): Promise<void> {
  row(setup, id).click();
  await settle();
}

async function choose(setup: SectionSetup, name: string): Promise<void> {
  level(setup, name).click();
  await settle();
}

test('site settings rows use the vivaldi site permission calls', async () => {
  const setup = await filled({
    prepare: (browser) => {
      browser.overrides = [{ origin: ORIGIN, permission: 'sound', setting: 'block' }];
    },
  });
  const { browser } = setup;
  assert.deepEqual(browser.named('getOverridesForSite'), [[ORIGIN]]);
  assert.deepEqual(browser.named('getEffectiveBlockingCategories'), [[PAGE_URL]]);
  assert.deepEqual(browser.named('contentSettings.get'), [
    ['javascript', PAGE_URL],
    ['popups', PAGE_URL],
  ]);
  assert.deepEqual(
    PERMISSION_IDS.map((id) => value(setup, id)),
    [PERMISSION_VALUES.allow, PERMISSION_VALUES.block, PERMISSION_VALUES.block],
  );
  assert.deepEqual(pressed(setup), ['ad_blocking_1']);
  await click(setup, 'javascript');
  await click(setup, 'popups');
  await click(setup, 'sound');
  assert.deepEqual(browser.named('setSitePermission'), [
    [ORIGIN, '*', 'javascript', 'block'],
    [ORIGIN, '*', 'popups', 'allow'],
    [ORIGIN, '*', 'sound', 'allow'],
  ]);
  assert.deepEqual(
    IDS.slice(0, 3).map((id) => value(setup, id)),
    [PERMISSION_VALUES.block, PERMISSION_VALUES.allow, PERMISSION_VALUES.allow],
  );
  assert.deepEqual(setup.reloaded, []);
  await choose(setup, 'ad_blocking_2');
  assert.deepEqual(browser.named('overrideBlockingCategoryForDomain'), [
    ['ad_blocking', 'example.com', { blocking_category: 'ad_blocking_2' }],
  ]);
  assert.deepEqual(browser.contentWrites, []);
  assert.deepEqual(setup.logger.errors, []);
});

test('each permission row is a switch with an icon, a name and a value, named for a screen reader', async () => {
  const setup = await filled();
  assert.deepEqual(
    setup.slot.querySelectorAll('[data-vivarcdi-setting]').map((node) => node.getAttribute('data-vivarcdi-setting')),
    IDS,
  );
  PERMISSION_IDS.forEach((id) => {
    const node = row(setup, id);
    const [icon, name, text, track] = node.children as PanelNode[];
    assert.equal(node.getAttribute('type'), 'button');
    assert.equal(node.getAttribute('role'), 'switch');
    assert.equal(icon?.innerHTML, PanelIcons[id]);
    assert.equal(name?.textContent, PANEL_TEXTS[id]);
    assert.equal(name?.attributes.size, 0);
    assert.equal(text?.hasAttribute('data-vivarcdi-setting-value'), true);
    assert.equal(track?.hasAttribute('data-vivarcdi-track'), true);
    assert.equal(node.getAttribute('aria-label'), `${PANEL_TEXTS[id]}: ${value(setup, id)}`);
  });
});

test('a changed permission offers a reload', async () => {
  const setup = await filled();
  assert.equal(row(setup, 'javascript').getAttribute('aria-checked'), 'true');
  assert.equal(row(setup, 'popups').getAttribute('aria-checked'), 'false');
  assert.equal(band(setup), null);
  await click(setup, 'javascript');
  assert.equal(row(setup, 'javascript').getAttribute('aria-checked'), 'false');
  await click(setup, 'popups');
  assert.equal(setup.slot.querySelectorAll('[data-vivarcdi-reload-band]').length, 1);
  assert.equal(band(setup)?.children[0]?.textContent, PANEL_TEXTS.reloadToApply);
  assert.deepEqual(setup.reloaded, []);
  found(setup.slot, 'button[data-vivarcdi-reload]').click();
  await settle();
  assert.deepEqual(setup.reloaded, [TAB_ID]);
  assert.equal(band(setup), null);
});

test('the blocking level is chosen in one step', async () => {
  const setup = await filled({ prepare: (browser) => void (browser.category = undefined) });
  const group = row(setup, 'blocking');
  assert.equal(group.getAttribute('role'), 'group');
  assert.deepEqual(
    group.querySelectorAll('button[data-vivarcdi-level]').map((node) => node.textContent),
    Object.values(BLOCKING_VALUES),
  );
  assert.deepEqual(pressed(setup), ['off']);
  await choose(setup, 'off');
  assert.deepEqual(setup.browser.named('overrideBlockingCategoryForDomain'), []);
  await choose(setup, 'ad_blocking_3');
  assert.deepEqual(pressed(setup), ['ad_blocking_3']);
  assert.deepEqual(setup.browser.named('overrideBlockingCategoryForDomain'), [
    ['ad_blocking', 'example.com', { blocking_category: 'ad_blocking_3' }],
  ]);
  assert.deepEqual(setup.reloaded, [TAB_ID]);
  assert.equal(band(setup), null);
  await choose(setup, 'off');
  assert.deepEqual(setup.browser.named('overrideBlockingCategoryForDomain').at(-1), ['ad_blocking', 'example.com', {}]);
  assert.deepEqual(setup.reloaded, [TAB_ID, TAB_ID]);
});

test('reset removes the values of the site', async () => {
  const setup = await filled();
  assert.equal(reset(setup).hasAttribute('hidden'), true);
  await click(setup, 'sound');
  assert.equal(reset(setup).hasAttribute('hidden'), false);
  reset(setup).click();
  await settle();
  assert.deepEqual(setup.browser.named('setSitePermission').at(-1), [ORIGIN, '*', 'sound', 'default']);
  assert.equal(setup.browser.named('setSitePermission').length, 2);
  assert.deepEqual(setup.browser.named('overrideBlockingCategoryForDomain'), []);
  assert.deepEqual(setup.reloaded, []);
  assert.ok(band(setup));
  assert.equal(reset(setup).hasAttribute('hidden'), true);

  const blocked = await filled({
    prepare: (browser) =>
      void (browser.exceptions = [
        { domain: 'example.com', selected_category: {} },
        { domain: 'other.test', selected_category: {} },
      ]),
  });
  assert.equal(reset(blocked).hasAttribute('hidden'), false);
  reset(blocked).click();
  await settle();
  assert.deepEqual(blocked.browser.named('overrideBlockingCategoryForDomain'), [['ad_blocking', 'example.com']]);
  assert.deepEqual(blocked.browser.named('setSitePermission'), []);
  assert.deepEqual(blocked.reloaded, [TAB_ID]);
  assert.equal(band(blocked), null);
  assert.equal(reset(blocked).hasAttribute('hidden'), true);
});

test('the setting rows are there before their values and ignore a click until then', async () => {
  const setup = start();
  assert.equal(setup.slot.querySelectorAll('[data-vivarcdi-setting]').length, IDS.length);
  row(setup, 'javascript').click();
  level(setup, 'off').click();
  await settle();
  assert.deepEqual(setup.browser.named('setSitePermission'), []);
  assert.deepEqual(setup.browser.named('overrideBlockingCategoryForDomain'), []);
});

test('a second click waits for the first change', async () => {
  const setup = await filled();
  level(setup, 'off').click();
  level(setup, 'ad_blocking_2').click();
  row(setup, 'sound').click();
  row(setup, 'sound').click();
  await settle();
  assert.equal(setup.browser.named('overrideBlockingCategoryForDomain').length, 1);
  assert.equal(setup.browser.named('setSitePermission').length, 1);
});

test('a setting row takes only the override of the whole site', async () => {
  const setup = await filled({
    prepare: (browser) => {
      browser.overrides = [
        { origin: ORIGIN, secondaryOrigin: 'https://other.test', permission: 'javascript', setting: 'block' },
        { origin: ORIGIN, permission: 'popups', setting: 'default' },
        { origin: ORIGIN, secondaryOrigin: '*', permission: 'sound', setting: 'ask' },
      ];
    },
  });
  assert.equal(value(setup, 'javascript'), PERMISSION_VALUES.allow);
  assert.equal(value(setup, 'popups'), PERMISSION_VALUES.block);
  assert.equal(value(setup, 'sound'), PERMISSION_VALUES.ask);
  await click(setup, 'sound');
  assert.deepEqual(setup.browser.named('setSitePermission'), [[ORIGIN, '*', 'sound', 'allow']]);
});

test('a blocking level that was not stored is told, logged and reloads nothing', async () => {
  const setup = await filled({ prepare: (browser) => void (browser.stored = false) });
  await choose(setup, 'ad_blocking_2');
  assert.deepEqual(setup.reloaded, []);
  assert.deepEqual(pressed(setup), ['ad_blocking_1']);
  assert.equal(setup.status(), PANEL_FAILURES.settingChange);
  assert.deepEqual(
    setup.logger.errors.map(([message]) => message),
    [PANEL_LOGS.settingFailed('change', 'blocking')],
  );
});

test('a blocking category the panel does not know reads custom and presses no segment', async () => {
  const setup = await filled({ prepare: (browser) => void (browser.category = 'ad_blocking_7') });
  assert.equal(value(setup, 'blocking'), 'Custom');
  assert.deepEqual(pressed(setup), []);
  await choose(setup, 'ad_blocking_1');
  assert.equal(value(setup, 'blocking'), '');
  assert.deepEqual(pressed(setup), ['ad_blocking_1']);
});

test('a reload that fails after the write is told and logged', async () => {
  const setup = await filled({ tabsFail: true });
  await choose(setup, 'ad_blocking_2');
  assert.deepEqual(pressed(setup), ['ad_blocking_2']);
  assert.equal(setup.status(), PANEL_FAILURES.reload);
  assert.deepEqual(
    setup.logger.errors.map(([message]) => message),
    ['could not reload the page'],
  );
});

test('a page without a web origin has the four rows off, says why once and reads nothing', async () => {
  for (const options of [{ url: 'file:///tmp/a.html' }, { url: 'vivaldi://settings' }, { url: '' }, { noTab: true }]) {
    const setup = await filled(options);
    const controls = setup.slot.querySelectorAll('button').filter((node) => !node.hasAttribute('data-vivarcdi-reset'));
    assert.equal(controls.length, 7);
    for (const control of controls) {
      assert.equal(control.getAttribute('aria-disabled'), 'true');
      assert.equal(control.getAttribute('title'), PANEL_REASONS.noOrigin);
      control.click();
    }
    await settle();
    assert.deepEqual(
      setup.slot.querySelectorAll('[data-vivarcdi-reason]').map((node) => node.textContent),
      [PANEL_REASONS.noOrigin],
    );
    assert.equal(reset(setup).hasAttribute('hidden'), true);
    assert.deepEqual(setup.browser.calls, []);
  }
});

test('a setting that cannot be read turns its row off, says why and is logged', async () => {
  const setup = await filled({ prepare: (browser) => void (browser.missing = true) });
  PERMISSION_IDS.forEach((id) => assert.equal(row(setup, id).getAttribute('title'), PANEL_REASONS.noApi));
  assert.equal(level(setup, 'off').getAttribute('title'), PANEL_REASONS.noApi);
  assert.equal(setup.status(), PANEL_FAILURES.settingRead);
  assert.deepEqual(
    setup.logger.errors.map(([message]) => message).sort(),
    [...IDS, 'exceptions'].map((id) => PANEL_LOGS.settingFailed('read', id)).sort(),
  );
});

test('a permission that cannot be written is told and logged', async () => {
  const setup = await filled();
  setup.browser.settings.setPermission = (): Promise<void> => Promise.reject(new Error('refused'));
  await click(setup, 'javascript');
  assert.equal(value(setup, 'javascript'), PERMISSION_VALUES.allow);
  assert.equal(band(setup), null);
  assert.equal(setup.status(), PANEL_FAILURES.settingChange);
  assert.deepEqual(
    setup.logger.errors.map(([message]) => message),
    [PANEL_LOGS.settingFailed('change', 'javascript')],
  );
});

test('setting values that arrive after the stop are dropped', async () => {
  const setup = start();
  setup.section.stop();
  await settle();
  PERMISSION_IDS.forEach((id) => assert.equal(value(setup, id), ''));
});
