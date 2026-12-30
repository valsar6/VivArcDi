import type { PageAddress } from './PageAddress.js';

/** The tabs of the page, in order. */
export const SETTINGS_TABS = [
  { id: 'look', name: 'Look' },
  { id: 'features', name: 'Features' },
  { id: 'import', name: 'Import from Arc' },
  { id: 'help', name: 'Help' },
] as const;

export type TabId = (typeof SETTINGS_TABS)[number]['id'];

const STEPS: Readonly<Record<string, number>> = { ArrowLeft: -1, ArrowRight: 1 };

interface Tab {
  readonly id: TabId;
  readonly button: HTMLElement;
  readonly panel: HTMLElement;
}

export class SettingsTabs {
  readonly #list: HTMLElement;
  readonly #address: PageAddress;
  readonly #tabs: readonly Tab[];
  #onOpen: () => void = () => undefined;

  /**
   * Four tabs and their panels, closed until `start`.
   *
   * @param list The element with the role `tablist`.
   * @param main Receives the panels.
   * @param address Names the section to open, and follows the open tab.
   */
  constructor(list: HTMLElement, main: HTMLElement, address: PageAddress) {
    this.#list = list;
    this.#address = address;
    this.#tabs = SETTINGS_TABS.map(({ id, name }) => this.#draw(id, name));
    list.replaceChildren(...this.#tabs.map(({ button }) => button));
    main.replaceChildren(...this.#tabs.map(({ panel }) => panel));
  }

  /** The panels, in the order of the tabs. */
  public get panels(): readonly HTMLElement[] {
    return this.#tabs.map(({ panel }) => panel);
  }

  /**
   * Adds a section at the end of a tab.
   *
   * @param tab The tab.
   * @param block The section; the address finds it by its id.
   */
  public place(tab: TabId, block: HTMLElement): void {
    this.#tabs.find(({ id }) => id === tab)?.panel.append(block);
  }

  /**
   * Opens the tab of the section in the address, or the first one, and follows both the address and the user.
   *
   * @param onOpen Called when the user or the address opens a tab.
   */
  public start(onOpen: () => void = (): void => undefined): void {
    this.#onOpen = onOpen;
    this.#list.addEventListener('keydown', (event) => this.#press(event));
    this.#address.onChange(() => {
      this.#onOpen();
      this.#follow();
    });
    this.#follow();
  }

  #follow(): void {
    const named = this.#address.read();
    const tab = this.#tabs.find(({ panel }) => this.#sectionsOf(panel).includes(named));
    this.#show(tab ?? (this.#tabs[0] as Tab));
    if (tab !== undefined && this.#sectionsOf(tab.panel)[0] !== named) {
      Array.from(tab.panel.children).find((section) => section.getAttribute('id') === named)?.scrollIntoView();
    }
  }

  #open(tab: Tab): void {
    this.#onOpen();
    this.#show(tab);
    this.#address.replace(this.#sectionsOf(tab.panel)[0] ?? '');
  }

  #show(open: Tab): void {
    for (const tab of this.#tabs) {
      tab.button.setAttribute('aria-selected', String(tab === open));
      tab.button.setAttribute('tabindex', tab === open ? '0' : '-1');
      tab.panel.toggleAttribute('hidden', tab !== open);
    }
  }

  #press(event: KeyboardEvent): void {
    const last = this.#tabs.length - 1;
    const from = this.#tabs.findIndex(({ button }) => button.getAttribute('aria-selected') === 'true');
    const step = STEPS[event.key];
    const to = step === undefined ? { Home: 0, End: last }[event.key] : (from + step + this.#tabs.length) % this.#tabs.length;
    const tab = to === undefined ? undefined : this.#tabs[to];
    if (tab === undefined) {
      return;
    }
    event.preventDefault();
    this.#open(tab);
    tab.button.focus();
  }

  #sectionsOf(panel: HTMLElement): string[] {
    return Array.from(panel.children).flatMap((section) => section.getAttribute('id') ?? []);
  }

  #draw(id: TabId, name: string): Tab {
    const document = this.#list.ownerDocument;
    const button = document.createElement('button');
    button.textContent = name;
    const panel = document.createElement('div');
    const tab = { id, button, panel };
    this.#mark(button, { type: 'button', role: 'tab', id: `settings-tab-${id}`, 'aria-controls': `settings-panel-${id}` });
    this.#mark(panel, { role: 'tabpanel', id: `settings-panel-${id}`, 'aria-labelledby': `settings-tab-${id}` });
    button.addEventListener('click', () => this.#open(tab));
    return tab;
  }

  #mark(element: HTMLElement, attributes: Readonly<Record<string, string>>): void {
    Object.entries(attributes).forEach(([name, value]) => element.setAttribute(name, value));
  }
}
