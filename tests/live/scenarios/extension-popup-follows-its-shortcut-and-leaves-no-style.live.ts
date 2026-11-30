import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { rectOf } from './addressPopups.js';
import type { Rect } from './addressPopups.js';
import { afterOpen, atPosition, closeWindow, EXTENSION_SHORTCUT, expectGone, openWindow, popupCss, readBounds, writeBounds } from './popupWindows.js';

const WITHIN = 2;
const KEPT = '__vivarcdiLiveExtensionPopup';
const SMALLER = { width: 900, height: 640, state: 'normal' };

async function offset(driver: Driver): Promise<{ x: number; y: number }> {
  const popup = await rectOf(driver, popupCss(driver, 'extension'));
  const shortcut = await rectOf(driver, EXTENSION_SHORTCUT);
  return { x: popup.left - shortcut.left, y: popup.top - shortcut.top };
}

function drift(before: { x: number; y: number }, after: { x: number; y: number }, what: string): string[] {
  const moved = Math.abs(before.x - after.x) > WITHIN || Math.abs(before.y - after.y) > WITHIN;
  return moved ? [`${what}: the popup is at ${JSON.stringify(after)} from its shortcut, it was at ${JSON.stringify(before)}`] : [];
}

async function followsResize(driver: Driver, before: { x: number; y: number }): Promise<string[]> {
  const original = await readBounds(driver);
  try {
    await writeBounds(driver, SMALLER);
    return drift(before, await offset(driver), 'after a resize of the window');
  } finally {
    await writeBounds(driver, original);
  }
}

async function followsRewrite(driver: Driver, before: { x: number; y: number }): Promise<string[]> {
  await driver.evaluate(`(() => { const node = document.querySelector(${JSON.stringify(popupCss(driver, 'extension'))}); node.style.left = '10px'; return true; })()`);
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

async function styleLeft(driver: Driver): Promise<string[]> {
  const style = await driver.evaluate<string>(`(() => { const node = window.${KEPT}; delete window.${KEPT}; return node ? node.style.translate + '|' + node.style.transform : 'no node'; })()`);
  return style === '|' || style === 'no node' ? [] : [`the popup node keeps a style we added after the close: translate and transform are ${JSON.stringify(style)}`];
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
      const problems: string[] = [];
      try {
        await openWindow(driver, 'extension');
        await afterOpen(driver);
        await driver.evaluate(`(() => { window.${KEPT} = document.querySelector(${JSON.stringify(popupCss(driver, 'extension'))}); return true; })()`);
        const before = await offset(driver);
        const arrow = await driver.evaluate<string>(`getComputedStyle(window.${KEPT}, '::before').display`);
        problems.push(...(arrow === 'none' ? [] : [`the arrow of the popup is shown (display ${arrow})`]));
        problems.push(...(await followsResize(driver, before)), ...(await followsRewrite(driver, before)), ...(await followsMove(driver)));
      } finally {
        await closeWindow(driver, 'extension');
      }
      await expectGone(driver, 'extension', 'the close');
      problems.push(...(await styleLeft(driver)));
      if (problems.length > 0) {
        throw new Error(problems.join('; '));
      }
    });
  },
};

export default scenario;
