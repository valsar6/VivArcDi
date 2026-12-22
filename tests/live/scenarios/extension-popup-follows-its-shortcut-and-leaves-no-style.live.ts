import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { rectOf } from './addressPopups.js';
import type { Rect } from './addressPopups.js';
import { afterOpen, atPosition, closeWindow, EXTENSION_SHORTCUT, expectGone, openWindow, popupCss, readBounds, writeBounds } from './popupWindows.js';
import { withPinnedFixture } from './siteControls.js';

const WITHIN = 2;
const KEPT = '__vivarcdiLiveExtensionPopup';
const SMALLER = { width: 900, height: 780, state: 'normal' };

async function offset(driver: Driver): Promise<{ x: number; y: number }> {
  const popup = await rectOf(driver, popupCss(driver, 'extension'));
  const shortcut = await rectOf(driver, EXTENSION_SHORTCUT);
  return { x: popup.left - shortcut.left, y: popup.top - shortcut.top };
}

function drift(before: { x: number; y: number }, after: { x: number; y: number }, what: string): string[] {
  const moved = Math.abs(before.x - after.x) > WITHIN || Math.abs(before.y - after.y) > WITHIN;
  return moved ? [`${what}: the popup is at ${JSON.stringify(after)} from its shortcut, it was at ${JSON.stringify(before)}`] : [];
}

async function transformOfPopup(driver: Driver): Promise<string> {
  return driver.evaluate<string>(`(() => { const node = document.querySelector(${quoteForJavaScriptSource(popupCss(driver, 'extension'))}); return node ? node.style.transform : 'no node'; })()`);
}

async function followsResize(driver: Driver, before: { x: number; y: number }, transform: string): Promise<string[]> {
  const original = await readBounds(driver);
  try {
    await writeBounds(driver, SMALLER);
    const after = await transformOfPopup(driver);
    const changed = after === transform ? [] : [`the transform of the popup is ${JSON.stringify(after)} after a resize, it was ${JSON.stringify(transform)}`];
    return [...drift(before, await offset(driver), 'after a resize of the window'), ...changed];
  } finally {
    await writeBounds(driver, original);
  }
}

async function followsRewrite(driver: Driver, before: { x: number; y: number }): Promise<string[]> {
  await driver.evaluate(`(() => { const node = document.querySelector(${quoteForJavaScriptSource(popupCss(driver, 'extension'))}); node.style.left = '10px'; return true; })()`);
  await afterOpen(driver);
  return drift(before, await offset(driver), 'after Vivaldi rewrote the position');
}

async function followsMove(driver: Driver): Promise<string[]> {
  const problems: string[] = [];
  await atPosition(driver, 'right', async () => {
    await afterOpen(driver);
    const popup: Rect = await rectOf(driver, popupCss(driver, 'extension'));
    const shortcut = await rectOf(driver, EXTENSION_SHORTCUT);
    if (popup.left > shortcut.right + WITHIN || popup.right < shortcut.left - WITHIN) {
      problems.push(`after the sidebar moved right the popup ${JSON.stringify(popup)} is not under its shortcut ${JSON.stringify(shortcut)}`);
    }
  });
  return problems;
}

async function styleLeft(driver: Driver, transform: string): Promise<string[]> {
  const style = await driver.evaluate<string>(`(() => { const node = window.${KEPT}; delete window.${KEPT}; return node ? node.style.translate + '|' + node.style.transform : 'no node'; })()`);
  const [translate = '', kept = ''] = style.split('|');
  if (style === 'no node' || (translate === '' && kept === transform)) return [];
  return [`the popup node keeps a style we added after the close: translate ${JSON.stringify(translate)}, transform ${JSON.stringify(kept)} (at the start ${JSON.stringify(transform)})`];
}

async function reopensClean(driver: Driver, before: { x: number; y: number }, transform: string): Promise<string[]> {
  await openWindow(driver, 'extension');
  await afterOpen(driver);
  const again = await transformOfPopup(driver);
  const problems = again === transform ? [] : [`the reopened popup has transform ${JSON.stringify(again)}, it was ${JSON.stringify(transform)} at the start`];
  problems.push(...drift(before, await offset(driver), 'after the reopen'));
  await closeWindow(driver, 'extension');
  await expectGone(driver, 'extension', 'the second close');
  return problems;
}

/**
 * Needs the fixture extension in the lab Vivaldi: run it with
 * `npm run live -- --extension tests/live/fixtures/extension --only 081`.
 */
const scenario: Scenario = {
  name: 'extension popup follows its shortcut and leaves no style',
  spec: '081',
  run: async (driver) => {
    await withAddressInTabBar(driver, async () => {
      await withPinnedFixture(driver, async () => {
        const problems: string[] = [];
        const start = { before: { x: 0, y: 0 }, transform: '' };
        try {
          await openWindow(driver, 'extension');
          await afterOpen(driver);
          await driver.evaluate(`(() => { window.${KEPT} = document.querySelector(${quoteForJavaScriptSource(popupCss(driver, 'extension'))}); return true; })()`);
          start.before = await offset(driver);
          start.transform = await transformOfPopup(driver);
          const arrow = await driver.evaluate<string>(`getComputedStyle(window.${KEPT}, '::before').display`);
          problems.push(...(arrow === 'none' ? [] : [`the arrow of the popup is shown (display ${arrow})`]));
          problems.push(...(await followsResize(driver, start.before, start.transform)), ...(await followsRewrite(driver, start.before)), ...(await followsMove(driver)));
        } finally {
          await closeWindow(driver, 'extension');
        }
        await expectGone(driver, 'extension', 'the close');
        problems.push(...(await styleLeft(driver, start.transform)), ...(await reopensClean(driver, start.before, start.transform)));
        if (problems.length > 0) {
          throw new Error(problems.join('; '));
        }
      });
    });
  },
};

export default scenario;
