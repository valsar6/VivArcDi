/** One application icon: `image` is a path relative to the settings page. */
export interface AppIcon {
  readonly id: string;
  readonly name: string;
  readonly image: string;
}

export const APP_ICONS: readonly AppIcon[] = [
  { id: 'vivarcdi', name: 'VivArcDi', image: 'icons/vivarcdi.svg' },
  { id: 'vivarcdi-dark', name: 'VivArcDi Dark', image: 'icons/vivarcdi-dark.svg' },
];

/**
 * @param id The id of an application icon.
 * @returns The placeholder command that applies it; spec 079 replaces it.
 */
export const ICON_COMMAND = (id: string): string => `vivarcdi icon apply ${id}`;
