/** The Vivaldi preference with the color scheme websites are asked for. */
export const WEBSITE_APPEARANCE_PREF = 'vivaldi.PreferredColorScheme';

/** The choices in the order they are offered, each with the value Vivaldi stores for it. */
export const WEBSITE_APPEARANCES = [
  { id: 'light', name: 'Light', value: 1 },
  { id: 'dark', name: 'Dark', value: 2 },
  { id: 'auto', name: 'Auto', value: 0 },
] as const;

export type WebsiteAppearance = (typeof WEBSITE_APPEARANCES)[number];
