import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { COPY_BUTTON, GROUP, SITE_BUTTON, TAB_BAR_FIELD, TRANSLATE_BUTTON, withAddressInTabBar } from './addressActions.js';
import { TOLERANCE } from './column.js';
import { INFO, closePanel, openPanel } from './addressEdit.js';
import { openTranslatePage, startTranslatePage } from './translatePage.js';

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

interface IconReading {
  name: string;
  shown: boolean;
  hit: boolean;
  box: Box | null;
}

interface Reading {
  icons: IconReading[];
  hidden: Array<{ name: string; shown: boolean }>;
}

const FIELD_GROUP = `${TAB_BAR_FIELD} ${GROUP}`;
const ICON_WAIT_MS = 3000;
const ICONS: ReadonlyArray<readonly [string, string]> = [
  ['Translate', `${FIELD_GROUP} ${TRANSLATE_BUTTON}`],
  ['Copy link', `${FIELD_GROUP} ${COPY_BUTTON}`],
  ['Site information', INFO],
];
const HIDDEN_BUTTONS: ReadonlyArray<readonly [string, string]> = [
  ['extension shortcut', `${FIELD_GROUP} [data-vivarcdi-address-action="extensionShortcut"]`],
  ['site controls', `${FIELD_GROUP} ${SITE_BUTTON}`],
];

function visibleSource(css: string): string {
  return `(() => {
    const element = document.querySelector(${JSON.stringify(css)});
    if (!element) return false;
    const style = getComputedStyle(element);
    const box = element.getBoundingClientRect();
    return style.display !== 'none' && style.visibility !== 'hidden' && box.width > 0 && box.height > 0;
  })()`;
}

const READ_SOURCE = `(() => {
  const read = (css) => {
    const element = document.querySelector(css);
    if (!element) return null;
    const style = getComputedStyle(element);
    const box = element.getBoundingClientRect();
    const shown = style.display !== 'none' && style.visibility !== 'hidden' && box.width > 0 && box.height > 0;
    const hit = shown ? document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2) : null;
    return {
      shown,
      hit: hit !== null && (element === hit || element.contains(hit)),
      box: { left: box.left, top: box.top, right: box.right, bottom: box.bottom },
    };
  };
  return {
    icons: ${JSON.stringify(ICONS)}.map(([name, css]) => ({ name, ...(read(css) ?? { shown: false, hit: false, box: null }) })),
    hidden: ${JSON.stringify(HIDDEN_BUTTONS)}.map(([name, css]) => ({ name, shown: read(css)?.shown === true })),
  };
})()`;

function boxOf(icon: IconReading): Box {
  return icon.box ?? { left: 0, top: 0, right: 0, bottom: 0 };
}

function orderProblems(icons: IconReading[]): string[] {
  const order = [...icons].sort((first, second) => boxOf(first).left - boxOf(second).left).map(({ name }) => name);
  const expected = icons.map(({ name }) => name);
  return JSON.stringify(order) === JSON.stringify(expected)
    ? []
    : [`the icons are in the order ${order.join(', ')}, not ${expected.join(', ')}`];
}

function rowProblems(icons: IconReading[]): string[] {
  const centers = icons.map((icon) => (boxOf(icon).top + boxOf(icon).bottom) / 2);
  const first = centers[0] ?? 0;
  return centers.every((center) => Math.abs(center - first) <= TOLERANCE)
    ? []
    : [`the icons are not on one row: their centres are at ${centers.map((center) => center.toFixed(1)).join(', ')}`];
}

function stepProblems(icons: IconReading[]): string[] {
  const boxes = icons.map(boxOf);
  const gaps = boxes.slice(1).map((box, index) => box.left - (boxes[index]?.right ?? 0));
  const equal = gaps.every((gap) => Math.abs(gap - (gaps[0] ?? 0)) <= TOLERANCE);
  if (gaps.some((gap) => gap < -TOLERANCE) || !equal) {
    return [`the steps between the icons are not equal: ${gaps.map((gap) => gap.toFixed(1)).join(', ')}`];
  }
  return [];
}

function iconProblems(reading: Reading): string[] {
  const missing = reading.icons.filter(({ shown }) => !shown).map(({ name }) => `the ${name} icon is not visible`);
  if (missing.length > 0) {
    return missing;
  }
  const hidden = reading.hidden.filter(({ shown }) => shown).map(({ name }) => `the ${name} button is visible while the address is open`);
  const missed = reading.icons.filter(({ hit }) => !hit).map(({ name }) => `the ${name} icon is not what a click at its centre reaches`);
  return [...hidden, ...missed, ...orderProblems(reading.icons), ...rowProblems(reading.icons), ...stepProblems(reading.icons)];
}

async function checkIcons(driver: Driver): Promise<void> {
  await Promise.all(ICONS.map(([, css]) => driver.waitFor(visibleSource(css), ICON_WAIT_MS))).catch(() => undefined);
  const problems = iconProblems(await driver.evaluate<Reading>(READ_SOURCE));
  if (problems.length > 0) {
    throw new Error(problems.join('; '));
  }
}

const scenario: Scenario = {
  name: 'the open address shows evenly spaced icons',
  spec: '119',
  run: async (driver) => {
    const page = await startTranslatePage();
    try {
      await withAddressInTabBar(driver, async () => {
        await openTranslatePage(driver, page.url);
        try {
          await openPanel(driver);
          await checkIcons(driver);
        } finally {
          await closePanel(driver);
        }
      });
    } finally {
      await page.close();
    }
  },
};

export default scenario;
