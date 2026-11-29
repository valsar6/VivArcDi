/** What running a command gave: written, failed, refused beforehand, or refused by a private window. */
export type CommandOutcome =
  | { readonly kind: 'done'; readonly message?: string }
  | { readonly kind: 'failed'; readonly message: string }
  | { readonly kind: 'refused'; readonly message: string }
  | { readonly kind: 'private'; readonly message: string };
