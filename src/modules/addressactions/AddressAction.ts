export type AddressActionId = 'copyLink' | 'siteControls' | 'extensionShortcut' | 'translate';

/** One button of the group in the address field: what it says, how it looks and what a click does. */
export interface AddressAction {
  readonly id: AddressActionId;
  /** Text of the `aria-label` and of the `title`. */
  readonly label: string;
  /** SVG markup of the icon. */
  readonly icon: string;
  /** True when the button cannot work while the active tab has no address. */
  readonly needsAddress: boolean;
  /** Extra attributes of the button. */
  readonly attributes?: Readonly<Record<string, string>> | undefined;
  /**
   * Runs the click; `anchor` is the button that was clicked, for the actions that open a popup window, and
   * `byKeyboard` is true when Enter or Space activated it rather than a pointer.
   */
  run(anchor: HTMLElement, byKeyboard?: boolean): Promise<void> | void;
}
