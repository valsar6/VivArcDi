import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as sass from 'sass';

const STYLES = fileURLToPath(new URL('../../src/styles/', import.meta.url));
const DARK_VARIABLES = ['--command-bar-card: #2a2a2c', '--little-arc-ink: #f2f2f2'];
const READABLE = 4.5;

type Channels = [number, number, number, number];

const compile = (): string => sass.compile(`${STYLES}little-arc.scss`).css;
const tokens = (): string => readFileSync(`${STYLES}_tokens.scss`, 'utf8');
const source = (): string => readFileSync(`${STYLES}little-arc.scss`, 'utf8');

function token(name: string): string {
  const value = new RegExp(`^\\${name}: ([^;]+);$`, 'm').exec(tokens())?.[1];
  assert.ok(value !== undefined, `${name} is defined in _tokens.scss`);
  return value.trim();
}

function hexChannels(hex: string): Channels {
  const full = hex.length === 3 ? [...hex].map((digit) => digit + digit).join('') : hex;
  const [red = 0, green = 0, blue = 0] = [0, 2, 4].map((offset) => parseInt(full.slice(offset, offset + 2), 16));
  return [red, green, blue, 255];
}

function parseColor(value: string): Channels {
  const text = value.trim();
  const hex = /^#([0-9a-f]+)$/i.exec(text)?.[1];
  if (hex !== undefined) {
    return hexChannels(hex);
  }
  const rgb = /^rgb\((\d+) (\d+) (\d+)(?: \/ (\d+)%)?\)$/.exec(text);
  assert.ok(rgb !== null, `cannot read the color ${value}`);
  const [, red = '0', green = '0', blue = '0', alpha = '100'] = rgb;
  return [Number(red), Number(green), Number(blue), Math.round((Number(alpha) * 255) / 100)];
}

function over([red, green, blue, alpha]: Channels, behind: Channels): Channels {
  const share = alpha / 255;
  const mix = (front: number, back: number): number => front * share + back * (1 - share);
  return [mix(red, behind[0]), mix(green, behind[1]), mix(blue, behind[2]), 255];
}

function luminance([red, green, blue]: Channels): number {
  const [r = 0, g = 0, b = 0] = [red, green, blue].map((channel) => {
    const unit = channel / 255;
    return unit <= 0.03928 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function ratio(first: Channels, second: Channels): number {
  const [light = 0, dark = 0] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}

function rulesSetting(css: string, value: string): string[] {
  return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, , body]) => (body ?? '').includes(value)).map(([rule]) => rule ?? '');
}

test('takes the dark colors of Little Arc and the command bar from the theme', () => {
  const css = compile();
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector, body]) => ({ selector: (selector ?? '').trim(), body: body ?? '' }));

  assert.doesNotMatch(css, /prefers-color-scheme/);
  for (const variable of DARK_VARIABLES) {
    const setting = rules.filter(({ body }) => body.includes(variable));
    assert.equal(setting.length, 1, `${variable} is set once`);
    assert.match(setting[0]?.selector ?? '', /^#browser(\[[^\]]+\])?\.theme-dark\b|^#browser\.theme-dark\b/);
  }
});

test('the selected command bar row is readable in light and dark mode', () => {
  const fill = token('$command-bar-selected');
  const ink = token('$command-bar-selected-ink');
  const host = token('$command-bar-host-selected');
  assert.equal(fill, '#4c50d9');
  assert.equal(ink, '#fff');
  assert.equal(host, 'rgb(255 255 255 / 85%)');

  assert.match(
    source(),
    /\[aria-selected='true'\] \{[\s\S]*?background-color: \$command-bar-selected;[\s\S]*?color: \$command-bar-selected-ink;[\s\S]*?color: \$command-bar-host-selected;/,
  );
  const css = compile();
  assert.equal(css.includes('#9095fb'), false, 'the old selection indigo is gone');
  assert.equal(rulesSetting(css, '#4c50d9').length, 1, 'the selection fill is written once, with no dark override');
  assert.equal(rulesSetting(css, 'rgba(255, 255, 255, 0.85)').length, 1, 'the host tint is written once, with no dark override');

  const card = parseColor(fill);
  const title = ratio(over(parseColor(ink), card), card);
  assert.ok(title >= READABLE, `the title of the selected row is ${title.toFixed(2)}:1`);
  const hostRatio = ratio(over(parseColor(host), card), card);
  assert.ok(hostRatio >= READABLE, `the host of the selected row is ${hostRatio.toFixed(2)}:1`);
});
