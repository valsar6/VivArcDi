import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NO_REPORT_TEXT, TroubleshootingSection } from '../../src/settings/sections/TroubleshootingSection.js';
import { sectionSetUp, settle } from './support.js';

const DIAGNOSTIC = 'self-check: active, 3 of 3 modules started, 0 failed (VivArcDi 1.0.0, Vivaldi 8.3, selectors 8.1)';

test('copies the boot diagnostic', async () => {
  const copied: string[] = [];
  const setup = sectionSetUp({ diagnostic: { read: () => Promise.resolve(DIAGNOSTIC) } });
  new TroubleshootingSection({ write: (text): Promise<void> => Promise.resolve(void copied.push(text)) }).render(setup.element, setup.services);
  await settle();
  const parts = setup.host.descendants();
  assert.equal(parts.find((node) => node.tagName === 'PRE')?.textContent, DIAGNOSTIC);
  assert.ok(parts.some((node) => node.tagName === 'A' && (node.getAttribute('href') ?? '').startsWith('https://')));
  parts.find((node) => node.tagName === 'BUTTON')?.click();
  await settle();
  assert.deepEqual(copied, [DIAGNOSTIC]);
});

test('says there is no report yet and copies nothing', async () => {
  const copied: string[] = [];
  const setup = sectionSetUp();
  new TroubleshootingSection({ write: (text): Promise<void> => Promise.resolve(void copied.push(text)) }).render(setup.element, setup.services);
  await settle();
  const parts = setup.host.descendants();
  assert.equal(parts.find((node) => node.tagName === 'PRE')?.textContent, NO_REPORT_TEXT);
  parts.find((node) => node.tagName === 'BUTTON')?.click();
  await settle();
  assert.deepEqual(copied, []);
});
