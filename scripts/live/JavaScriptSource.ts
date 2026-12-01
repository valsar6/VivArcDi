const BACKSLASH = '\\';
const LINE_SEPARATOR = JSON.parse('"\\u2028"') as string;
const PARAGRAPH_SEPARATOR = JSON.parse('"\\u2029"') as string;

const UNSAFE_JS_SOURCE_CHARS: Record<string, string> = {
  '<': `${BACKSLASH}u003C`,
  '>': `${BACKSLASH}u003E`,
  '/': `${BACKSLASH}u002F`,
};

/**
 * Quotes a value as a JavaScript source string. `JSON.stringify` already writes the quotes and
 * escapes the backslashes, the quotes and the control characters; the characters that can end an
 * inline script are written as escapes too, so the literal is safe in every source position.
 *
 * @param value The value to quote.
 * @returns The quoted literal.
 */
export const quoteForJavaScriptSource = (value: string): string =>
  JSON.stringify(value)
    .replace(/[<>/]/g, (char) => UNSAFE_JS_SOURCE_CHARS[char] ?? char)
    .split(LINE_SEPARATOR)
    .join(`${BACKSLASH}u2028`)
    .split(PARAGRAPH_SEPARATOR)
    .join(`${BACKSLASH}u2029`);
