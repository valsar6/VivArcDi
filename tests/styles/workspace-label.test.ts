import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import * as sass from 'sass';

const STYLES = fileURLToPath(new URL('../../src/styles/', import.meta.url));
const MARKER = 'body[data-vivarcdi-workspace-name="hidden"]';
const BUTTON = 'button[data-name="WorkspaceButton"]';

interface Rule {
  selector: string;
  body: string;
}

const quoted = (selector: string): string => selector.replace(/=([\w-]+)\]/g, '="$1"]');
const rulesOf = (css: string): Rule[] => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector, body]) => ({ selector: quoted((selector ?? '').trim()), body: body ?? '' }));

test('hides the workspace label only under its marker', () => {
  const rules = rulesOf(sass.compile(`${STYLES}workspace-label.scss`).css);

  assert.ok(rules.length > 0, 'the stylesheet has a rule');
  for (const { selector, body } of rules) {
    for (const part of selector.split(/,\n?/).map((item) => item.trim())) {
      assert.ok(part.startsWith(MARKER), `${part} starts with the marker`);
      assert.ok(part.includes(BUTTON), `${part} targets the workspace button`);
      assert.match(part, /\.button-title\s*$/, `${part} ends at the label`);
      assert.doesNotMatch(part, /icon|svg/i, `${part} leaves the icon alone`);
    }
    assert.match(body, /display:\s*none/);
  }
});
