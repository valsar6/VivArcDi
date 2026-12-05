import type { CdpConnection } from './cdp/CdpConnection.js';

export type Modifier = 'Alt' | 'Control' | 'Meta' | 'Shift';

const MODIFIER_BITS: Record<Modifier, number> = { Alt: 1, Control: 2, Meta: 4, Shift: 8 };

interface KeyDefinition {
  code: string;
  virtualKeyCode: number;
  text?: string;
}

const PUNCTUATION_KEYS: Readonly<Record<string, KeyDefinition>> = {
  ',': { code: 'Comma', virtualKeyCode: 188 },
  '.': { code: 'Period', virtualKeyCode: 190 },
  ';': { code: 'Semicolon', virtualKeyCode: 186 },
  '/': { code: 'Slash', virtualKeyCode: 191 },
  '[': { code: 'BracketLeft', virtualKeyCode: 219 },
  ']': { code: 'BracketRight', virtualKeyCode: 221 },
  '\\': { code: 'Backslash', virtualKeyCode: 220 },
  "'": { code: 'Quote', virtualKeyCode: 222 },
  '`': { code: 'Backquote', virtualKeyCode: 192 },
  '-': { code: 'Minus', virtualKeyCode: 189 },
  '=': { code: 'Equal', virtualKeyCode: 187 },
};

const NAMED_KEYS: Readonly<Record<string, KeyDefinition>> = {
  Enter: { code: 'Enter', virtualKeyCode: 13, text: '\r' },
  Tab: { code: 'Tab', virtualKeyCode: 9 },
  Escape: { code: 'Escape', virtualKeyCode: 27 },
  Backspace: { code: 'Backspace', virtualKeyCode: 8 },
  Delete: { code: 'Delete', virtualKeyCode: 46 },
  Home: { code: 'Home', virtualKeyCode: 36 },
  End: { code: 'End', virtualKeyCode: 35 },
  PageUp: { code: 'PageUp', virtualKeyCode: 33 },
  PageDown: { code: 'PageDown', virtualKeyCode: 34 },
  ArrowLeft: { code: 'ArrowLeft', virtualKeyCode: 37 },
  ArrowUp: { code: 'ArrowUp', virtualKeyCode: 38 },
  ArrowRight: { code: 'ArrowRight', virtualKeyCode: 39 },
  ArrowDown: { code: 'ArrowDown', virtualKeyCode: 40 },
  ' ': { code: 'Space', virtualKeyCode: 32, text: ' ' },
};

/**
 * @param key Key name, e.g. `Enter`, or one character, e.g. `t`.
 * @returns The physical code, the virtual key code and the text of the key.
 * @throws {Error} When the driver has no definition for a named key.
 */
function keyDefinition(key: string): KeyDefinition {
  const named = NAMED_KEYS[key];
  if (named !== undefined) {
    return named;
  }
  if (key.length !== 1) {
    throw new Error(`The key ${JSON.stringify(key)} has no definition in the driver`);
  }
  const punctuation = PUNCTUATION_KEYS[key];
  if (punctuation !== undefined) {
    return { ...punctuation, text: key };
  }
  const upper = key.toUpperCase();
  const code = /^[0-9]$/.test(key) ? `Digit${key}` : `Key${upper}`;
  return { code, virtualKeyCode: upper.charCodeAt(0), text: key };
}

/**
 * Presses and releases one key on a debugging target, with its physical code, its virtual key code and,
 * for a key that makes text, that text.
 *
 * @param cdp Connection to the target that receives the key.
 * @param key Key name, e.g. `Enter`, or one character, e.g. `t`.
 * @param modifiers Keys held down meanwhile.
 * @throws {Error} When the driver has no definition for a named key.
 */
export async function pressKey(cdp: CdpConnection, key: string, modifiers: Modifier[]): Promise<void> {
  const bits = modifiers.reduce((sum, modifier) => sum | MODIFIER_BITS[modifier], 0);
  const { code, virtualKeyCode, text } = keyDefinition(key);
  const common = { key, code, windowsVirtualKeyCode: virtualKeyCode, nativeVirtualKeyCode: virtualKeyCode, modifiers: bits };
  await cdp.send('Input.dispatchKeyEvent', {
    type: text === undefined ? 'rawKeyDown' : 'keyDown',
    ...common,
    ...(text === undefined ? {} : { text, unmodifiedText: text }),
  });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...common });
}
