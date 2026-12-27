/** A row of a wave preview: a full-width row, a group of small buttons or a vertical spacer. */
export interface PreviewRow {
  readonly kind: 'row' | 'group' | 'spacer';
  readonly width: 'full' | 'fit';
  readonly items: number;
}

/** The rows above (`before`) and below (`after`) the tab strip. */
export interface PreviewShape {
  readonly before: readonly PreviewRow[];
  readonly after: readonly PreviewRow[];
}

/** What the window serves about one wave. */
export interface WaveInfo {
  readonly id: string;
  readonly name: string;
  readonly italianName: string;
  readonly icon: string;
  readonly keepsCopy: boolean;
  readonly preview: PreviewShape;
}

/** The waves service as the page sees it, over the bridge. */
export interface WavesApi {
  waves(): Promise<readonly WaveInfo[]>;
  current(): Promise<string | null>;
  needsConfirmation(id: string): Promise<boolean>;
  choose(id: string, choice: { readonly confirmed: boolean }): Promise<void>;
  onChange(listener: (current: string | null) => void): () => void;
}

/** The channel of the waves bridge. */
export const WAVES_CHANNEL = 'waves';

/** The message the window pushes on the port when the current wave changes. */
export const WAVES_CHANGED = 'waves-changed';

/** The confirmation the page and the popover show before replacing custom toolbar lists. */
export const CONFIRM_TEXT = 'Your toolbar buttons match no wave. Choosing a wave replaces them; VivArcDi keeps a copy.';

/** The confirmation shown when choosing a wave loses the edits made after another one. */
export const CONFIRM_LOSS_TEXT = 'Choosing this wave replaces your toolbar buttons, and your latest changes to them are lost.';

/**
 * @param wave The wave the user chose.
 * @returns The confirmation that says what happens to the user's buttons.
 */
export function confirmTextOf(wave: Pick<WaveInfo, 'keepsCopy'>): string {
  return wave.keepsCopy ? CONFIRM_TEXT : CONFIRM_LOSS_TEXT;
}

/** The button that accepts replacing the custom toolbar lists. */
export const CONFIRM_BUTTON = 'Replace my buttons';
