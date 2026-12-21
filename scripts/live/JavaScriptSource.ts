const UNSAFE_JS_SOURCE_CHARS: Record<string, string> = {
  '<': '\\u003C',
  '>': '\\u003E',
  '/': '\\u002F',
  '\b': '\\b',
  '\f': '\\f',
  '\n': '\\n',
  '\r': '\\r',
  '\t': '\\t',
  '\0': '\\0',
  '\u2028': '\\u2028',
  '\u2029': '\\u2029',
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
  JSON.stringify(value).replace(/[<>/\b\f\n\r\t\0\u2028\u2029]/g, (char) => UNSAFE_JS_SOURCE_CHARS[char] ?? char);
