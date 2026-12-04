import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import * as sass from 'sass';

const STYLES = fileURLToPath(new URL('../../src/styles/', import.meta.url));
const DARK_VARIABLES = ['--command-bar-card: #2a2a2c', '--little-arc-ink: #f2f2f2'];

test('takes the dark colors of Little Arc and the command bar from the theme', () => {
  const css = sass.compile(`${STYLES}little-arc.scss`).css;
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector, body]) => ({ selector: (selector ?? '').trim(), body: body ?? '' }));

  assert.doesNotMatch(css, /prefers-color-scheme/);
  for (const variable of DARK_VARIABLES) {
    const setting = rules.filter(({ body }) => body.includes(variable));
    assert.equal(setting.length, 1, `${variable} is set once`);
    assert.match(setting[0]?.selector ?? '', /^#browser(\[[^\]]+\])?\.theme-dark\b|^#browser\.theme-dark\b/);
  }
});
