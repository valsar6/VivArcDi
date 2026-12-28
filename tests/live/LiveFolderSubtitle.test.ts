import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Driver } from '../../scripts/live/Driver.js';
import type { SubtitleReading } from './scenarios/liveFolderSubtitle.js';
import { gradientStops, readSubtitleRow, subtitleProblems } from './scenarios/liveFolderSubtitle.js';
import type { Rgba } from './scenarios/vivaldiSkin.js';

const ARCLIGHT_SPACE: Rgba = [208, 201, 197, 255];
const ARCLIGHT_IMAGE = 'linear-gradient(135deg, rgb(243, 184, 172), rgb(208, 201, 197), rgb(138, 227, 242))';
const ARCDARK_SPACE: Rgba = [80, 29, 60, 255];
const ARCDARK_IMAGE = 'linear-gradient(180deg, rgb(46, 17, 65), rgb(80, 29, 60), rgb(95, 36, 58))';
const MUTED_LIGHT = 'color(srgb 0.129412 0.129412 0.129412 / 0.75)';
const MUTED_DARK = 'color(srgb 0.94902 0.94902 0.94902 / 0.75)';

function reading(overrides: Partial<SubtitleReading>): SubtitleReading {
  return {
    look: true,
    gradient: true,
    image: ARCLIGHT_IMAGE,
    color: MUTED_LIGHT,
    opacity: '1',
    activeRow: 'rgb(255, 255, 255)',
    ...overrides,
  };
}

test('gradientStops reads the stops of the linear gradient of the browser root', () => {
  assert.deepEqual(gradientStops(ARCLIGHT_IMAGE), [
    [243, 184, 172, 255],
    [208, 201, 197, 255],
    [138, 227, 242, 255],
  ]);
  assert.deepEqual(gradientStops('none'), []);
  assert.deepEqual(gradientStops('url("data:image/svg+xml,%3Csvg%3E%3C/svg%3E"), linear-gradient(180deg, rgb(46, 17, 65), rgb(95, 36, 58))'), [
    [46, 17, 65, 255],
    [95, 36, 58, 255],
  ]);
});

test('the muted subtitle of a Live Folder row is readable on every theme palette', () => {
  assert.deepEqual(subtitleProblems('arclight', reading({}), ARCLIGHT_SPACE), []);
  assert.deepEqual(
    subtitleProblems('arcdark', reading({ color: MUTED_DARK, image: ARCDARK_IMAGE, activeRow: 'rgb(103, 40, 119)' }), ARCDARK_SPACE),
    [],
  );
  assert.deepEqual(
    subtitleProblems('arcdarkpure', reading({ gradient: false, image: 'none', color: MUTED_DARK, activeRow: 'rgb(50, 50, 50)' }), [21, 21, 21, 255]),
    [],
  );
});

test('the subtitle at 65% opacity is reported on the space color and every gradient stop', () => {
  const problems = subtitleProblems('arclight', reading({ color: 'rgb(33, 33, 33)', opacity: '0.65' }), ARCLIGHT_SPACE);
  assert.equal(problems.length, 4);
  assert.ok(problems[0]?.includes('#d0c9c5 (rest)'), problems[0]);
  assert.ok(problems[0]?.includes('4.08:1, under 4.5:1'), problems[0]);
  assert.ok(problems[1]?.includes('#f3b8ac (rest)'), problems[1]);
  assert.ok(problems[1]?.includes('4.00:1'), problems[1]);
});

test('the subtitle on the active pill is checked against its own fill', () => {
  const problems = subtitleProblems('arclight', reading({ color: 'rgb(200, 200, 200)', gradient: false, image: 'none', activeRow: 'rgb(255, 255, 255)' }), [21, 21, 21, 255]);
  assert.equal(problems.length, 1);
  assert.ok(problems[0]?.includes('(active)'), problems[0]);
  assert.ok(problems[0]?.includes('#ffffff (active)'), problems[0]);
});

test('the reading is missing when the look mark, the gradient or the title colors are missing', () => {
  assert.deepEqual(subtitleProblems('arclight', reading({ look: false }), ARCLIGHT_SPACE), [
    'arclight: the sidebar shows no look mark (data-vivarcdi-look)',
  ]);
  assert.deepEqual(subtitleProblems('arclight', reading({ image: 'none' }), ARCLIGHT_SPACE), [
    'arclight: the gradient of the palette cannot be read: none',
  ]);
  assert.deepEqual(subtitleProblems('arclight', reading({ color: 'currentcolor' }), ARCLIGHT_SPACE), [
    'arclight: cannot read the subtitle color "currentcolor"',
    'arclight: cannot read the subtitle color "currentcolor"',
    'arclight: cannot read the subtitle color "currentcolor"',
    'arclight: cannot read the subtitle color "currentcolor"',
    'arclight: cannot read the subtitle color "currentcolor"',
  ]);
});

test('readSubtitleRow draws the live folder rows in the tab bar and reads them', async () => {
  let expression = '';
  const driver = {
    selector: (name: string): string => `#${name}`,
    evaluate: async (text: string): Promise<unknown> => {
      expression = text;
      return reading({});
    },
  } as unknown as Driver;
  assert.deepEqual(await readSubtitleRow(driver), reading({}));
  assert.ok(expression.includes('"#tabsContainer"'), 'the rows go into the tab bar');
  assert.ok(expression.includes('vivarcdi-folders-subtitle'), 'the rows carry the subtitle class of the folders section');
  assert.ok(expression.includes('data-vivarcdi-live-label'), 'the folder row carries the LIVE label');
  assert.ok(expression.includes('data-vivarcdi-link-active'), 'one row is the active link');
});
