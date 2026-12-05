import type { ShortcutKey } from '../../core/dom/ShortcutKeys.js';

type PressedKey = ShortcutKey & Pick<KeyboardEvent, 'code'>;

const PUNCTUATION: Readonly<Record<string, string>> = {
  ',': 'Comma',
  '.': 'Period',
  ';': 'Semicolon',
  '/': 'Slash',
  '[': 'BracketLeft',
  ']': 'BracketRight',
  '-': 'Minus',
  '=': 'Equal',
};

const MODIFIERS = ['mod', 'alt', 'shift'];

const codeOf = (key: string): string | null => {
  if (/^[a-z]$/i.test(key)) {
    return `Key${key.toUpperCase()}`;
  }
  if (/^\d$/.test(key)) {
    return `Digit${key}`;
  }
  return PUNCTUATION[key] ?? null;
};

export class ShortcutPattern {
  #code: string;
  #modifiers: ReadonlySet<string>;

  private constructor(code: string, modifiers: ReadonlySet<string>) {
    this.#code = code;
    this.#modifiers = modifiers;
  }

  /**
   * Reads a combination such as `Mod+Alt+,`: any of `Mod` (Cmd or Ctrl), `Alt` and `Shift`, then
   * one key, a letter, a digit or one of `, . ; / [ ] - =`.
   *
   * @param text The combination as written in `config.json`.
   * @returns The pattern, or null when the text is not a combination.
   */
  public static parse(text: string): ShortcutPattern | null {
    const parts = text.split('+').map((part) => part.trim());
    const key = parts.pop() ?? '';
    const modifiers = parts.map((part) => part.toLowerCase());
    const code = codeOf(key);
    if (code === null || !modifiers.every((modifier) => MODIFIERS.includes(modifier))) {
      return null;
    }
    return new ShortcutPattern(code, new Set(modifiers));
  }

  /**
   * @returns Whether the combination has `Mod` or `Alt`, so that it cannot be plain typing.
   */
  public get hasModOrAlt(): boolean {
    return this.#modifiers.has('mod') || this.#modifiers.has('alt');
  }

  /**
   * The key is matched by its physical code, because Option changes the character a key gives on macOS.
   *
   * @param event A key press, with its `code`.
   * @returns Whether the press is exactly this combination.
   */
  public matches(event: PressedKey): boolean {
    return event.code === this.#code
      && (event.metaKey || event.ctrlKey) === this.#modifiers.has('mod')
      && event.altKey === this.#modifiers.has('alt')
      && event.shiftKey === this.#modifiers.has('shift');
  }
}
