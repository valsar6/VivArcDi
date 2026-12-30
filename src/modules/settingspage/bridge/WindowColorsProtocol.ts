/** The `vivarcdi` value of the color channel. */
export const WINDOW_COLORS_CHANNEL = 'window-colors';

/** The one call of the channel: it gives the colors and changes nothing. */
export const READ_COLORS = 'read';

/** The `vivarcdi` value of the message the window pushes when its colors change. */
export const WINDOW_COLORS_CHANGED = 'window-colors-changed';

/** The colors a window wears, as its stylesheet gives them. */
export interface WindowColors {
  /** The color of the tab column. */
  readonly space: string;
  /** The color of the text on the space. */
  readonly ink: string;
  /** The gradient painted in place of the space, or an empty text. */
  readonly gradient: string;
  /** The highlight of the Vivaldi theme. */
  readonly highlight: string;
}

const NAMES = ['space', 'ink', 'gradient', 'highlight'] as const;

/**
 * Reads the colors out of a message.
 *
 * @param value Anything a `chrome.runtime` message may carry.
 * @returns The colors, or null when one of them is not a text.
 */
export function asWindowColors(value: unknown): WindowColors | null {
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const record = value as Record<string, unknown>;
  return NAMES.every((name) => typeof record[name] === 'string') ? (value as WindowColors) : null;
}
