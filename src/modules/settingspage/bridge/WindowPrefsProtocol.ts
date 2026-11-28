/** The channel of the window-preferences bridge. */
export const WINDOW_PREFS_CHANNEL = 'window-prefs';

/** The window preferences as the page sees them, over the bridge. */
export interface WindowPrefsApi {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown): Promise<void>;
}
