import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PanelIcons } from '../../../../src/modules/addressactions/panel/PanelIcons.js';
import {
  BLOCKING_VALUES,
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

const start = (options: SectionOptions = {}): SectionSetup =>
  startSection((host, parts) => new SiteSettingsRows(host, parts), options);

async function filled(options: SectionOptions = {}): Promise<SectionSetup> {
  const setup = start(options);
  await settle();
  return setup;
}

const row = ({ slot }: SectionSetup, id: Id): PanelNode => found(slot, `button[data-vivarcdi-setting="${id}"]`);

const value = (setup: SectionSetup, id: Id): string =>
  found(row(setup, id), '[data-vivarcdi-setting-value]').textContent;

async function click(setup: SectionSetup, id: Id): Promise<void> {
  row(setup, id).click();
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
    IDS.map((id) => value(setup, id)),
    [PERMISSION_VALUES.allow, PERMISSION_VALUES.block, PERMISSION_VALUES.block, BLOCKING_VALUES.ad_blocking_1],
  );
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
  await click(setup, 'blocking');
  assert.deepEqual(browser.named('overrideBlockingCategoryForDomain'), [
    ['ad_blocking', 'example.com', { blocking_category: 'ad_blocking_2' }],
  ]);
  assert.deepEqual(browser.contentWrites, []);
  assert.deepEqual(setup.logger.errors, []);
});

test('each setting row is an icon, a name and a value, named for a screen reader', async () => {
  const setup = await filled();
  const rows = setup.slot.querySelectorAll('button[data-vivarcdi-setting]');
  assert.deepEqual(
    rows.map((node) => node.getAttribute('data-vivarcdi-setting')),
    IDS,
  );
  IDS.forEach((id) => {
    const node = row(setup, id);
    const [icon, name, text] = node.children as PanelNode[];
    assert.equal(node.getAttribute('type'), 'button');
    assert.equal(icon?.innerHTML, PanelIcons[id]);
    assert.equal(name?.textContent, PANEL_TEXTS[id]);
    assert.equal(name?.attributes.size, 0);
    assert.equal(text?.hasAttribute('data-vivarcdi-setting-value'), true);
    assert.equal(node.getAttribute('aria-label'), `${PANEL_TEXTS[id]}: ${value(setup, id)}`);
  });
});

test('the setting rows are there before their values and ignore a click until then', async () => {
  const setup = start();
  assert.equal(setup.slot.querySelectorAll('button[data-vivarcdi-setting]').length, IDS.length);
  row(setup, 'javascript').click();
  row(setup, 'blocking').click();
  await settle();
  assert.deepEqual(setup.browser.named('setSitePermission'), []);
  assert.deepEqual(setup.browser.named('overrideBlockingCategoryForDomain'), []);
});

test('a second click on a row waits for the first change', async () => {
  const setup = await filled();
  row(setup, 'blocking').click();
  row(setup, 'blocking').click();
  await settle();
  assert.equal(setup.browser.named('overrideBlockingCategoryForDomain').length, 1);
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

test('the blocking row goes through the levels and reloads the tab after each one', async () => {
  const setup = await filled({ prepare: (browser) => void (browser.category = undefined) });
  const seen = [value(setup, 'blocking')];
  for (let step = 0; step < 4; step += 1) {
    await click(setup, 'blocking');
    seen.push(value(setup, 'blocking'));
  }
  assert.deepEqual(seen, [
    BLOCKING_VALUES.off,
    BLOCKING_VALUES.ad_blocking_1,
    BLOCKING_VALUES.ad_blocking_2,
    BLOCKING_VALUES.ad_blocking_3,
    BLOCKING_VALUES.off,
  ]);
  assert.deepEqual(setup.browser.named('overrideBlockingCategoryForDomain').at(-1), ['ad_blocking', 'example.com', {}]);
  assert.deepEqual(setup.reloaded, [TAB_ID, TAB_ID, TAB_ID, TAB_ID]);
});

test('a blocking level that was not stored is logged and reloads nothing', async () => {
  const setup = await filled({ prepare: (browser) => void (browser.stored = false) });
  await click(setup, 'blocking');
  assert.deepEqual(setup.reloaded, []);
  assert.equal(value(setup, 'blocking'), BLOCKING_VALUES.ad_blocking_1);
  assert.deepEqual(
    setup.logger.errors.map(([message]) => message),
    [PANEL_LOGS.settingFailed('change', 'blocking')],
  );
});

test('a blocking category the panel does not know reads custom and the next click sets light', async () => {
  const setup = await filled({ prepare: (browser) => void (browser.category = 'ad_blocking_7') });
  assert.equal(value(setup, 'blocking'), 'Custom');
  await click(setup, 'blocking');
  assert.deepEqual(setup.browser.named('overrideBlockingCategoryForDomain'), [
    ['ad_blocking', 'example.com', { blocking_category: 'ad_blocking_1' }],
  ]);
  assert.equal(value(setup, 'blocking'), BLOCKING_VALUES.ad_blocking_1);
});

test('a reload that fails after the write is logged', async () => {
  const setup = await filled({ tabsFail: true });
  await click(setup, 'blocking');
  assert.equal(value(setup, 'blocking'), BLOCKING_VALUES.ad_blocking_2);
  assert.deepEqual(
    setup.logger.errors.map(([message]) => message),
    ['could not reload the page'],
  );
});

test('a page without a web origin has the four rows off and reads nothing', async () => {
  for (const options of [{ url: 'file:///tmp/a.html' }, { url: 'vivaldi://settings' }, { url: '' }, { noTab: true }]) {
    const setup = await filled(options);
    for (const id of IDS) {
      assert.equal(row(setup, id).getAttribute('aria-disabled'), 'true');
      assert.equal(row(setup, id).getAttribute('title'), PANEL_REASONS.noOrigin);
      assert.equal(row(setup, id).getAttribute('aria-label'), PANEL_TEXTS[id]);
      await click(setup, id);
    }
    assert.deepEqual(setup.browser.calls, []);
  }
});

test('a setting that cannot be read turns its row off and is logged', async () => {
  const setup = await filled({ prepare: (browser) => void (browser.missing = true) });
  IDS.forEach((id) => assert.equal(row(setup, id).getAttribute('title'), PANEL_REASONS.noApi));
  assert.deepEqual(
    setup.logger.errors.map(([message]) => message).sort(),
    IDS.map((id) => PANEL_LOGS.settingFailed('read', id)).sort(),
  );
});

test('a permission that cannot be written is logged', async () => {
  const setup = await filled();
  setup.browser.settings.setPermission = (): Promise<void> => Promise.reject(new Error('refused'));
  await click(setup, 'javascript');
  assert.equal(value(setup, 'javascript'), PERMISSION_VALUES.allow);
  assert.deepEqual(
    setup.logger.errors.map(([message]) => message),
    [PANEL_LOGS.settingFailed('change', 'javascript')],
  );
});

test('setting values that arrive after the stop are dropped', async () => {
  const setup = start();
  setup.section.stop();
  await settle();
  IDS.forEach((id) => assert.equal(value(setup, id), ''));
});
