export type PageActionId = 'share' | 'qr' | 'translate' | 'capture';

/** `close` asks the row to close the panel; `stay` leaves it as the action left it. */
export type PageActionOutcome = 'close' | 'stay';

/** Why a page action cannot work: what the user reads and what the log names. */
export interface Unavailable {
  tooltip: string;
  missing: string;
}

/** Where a page action sits in the panel of one opening. */
export interface PageActionPlace {
  /** The button of the action. */
  button: HTMLElement;
  /** The section, which receives what an action shows under the row. */
  slot: HTMLElement;
}

/** One button of the page actions row. */
export interface PageAction {
  readonly id: PageActionId;
  /** The name of the button for the tab. */
  label(tab: chrome.tabs.Tab): string;
  /** Null when the action can work. */
  unavailable(): Unavailable | null;
  /** Called inside the click, with nothing awaited before it. */
  run(tab: chrome.tabs.Tab): Promise<PageActionOutcome> | PageActionOutcome;
  /** Tells the action where it is drawn. */
  mount?(place: PageActionPlace): void;
  /** Closes what the action shows under the row and focuses its button; false when it shows nothing. */
  dismiss?(): boolean;
  /** Drops the answers still on their way. */
  unmount?(): void;
}
