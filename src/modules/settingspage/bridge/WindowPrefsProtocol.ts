/** The `vivarcdi` value of the window-preferences channel. */
export const WINDOW_PREFS_CHANNEL = 'window-prefs';

/** The error name for a key that is not on the allow-list. */
export const REFUSED = 'refused';

/** The error name for a write in a private window. */
export const PRIVATE = 'private';

/** The window preferences as the page sees them, over the bridge. */
export interface WindowPrefsApi {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown): Promise<void>;
}
