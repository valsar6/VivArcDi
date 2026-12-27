import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';

export const BEFORE = 'vivaldi.toolbars.tabbar_before';
export const AFTER = 'vivaldi.toolbars.tabbar_after';
export const WAVE_ATTRIBUTE = 'data-vivarcdi-wave';
export const WAVES_KEY = 'vivarcdi.waves';

const WIDE_SHARE = 0.8;
const EDIT_SETTLE_MS = 300;
const SPACER_NAMES = ['Spacer', 'FlexibleSpacer', 'PanelWidthSpacer', 'Divider'];

export interface ToolbarLists {
  before: string[];
  after: string[];
}

export const RIPPLE: ToolbarLists = {
  before: ['WorkspaceButton', 'FlexibleSpacer', 'TabsTrash', 'TabButton'],
  after: [],
};

export const SWELL: ToolbarLists = {
  before: ['WorkspaceButton', 'FlexibleSpacer', 'SyncedTabs'],
  after: ['FlexibleSpacer', 'TabsTrash', 'FlexibleSpacer', 'NewTab'],
};

export const BREAKING_WAVE: ToolbarLists = {
  before: ['Spacer'],
  after: ['FlexibleSpacer', 'WorkspaceButton', 'FlexibleSpacer', 'NewTab'],
};

export interface ShownToolbars {
  before: string[];
  after: string[];
}

function namesIn(side: 'before' | 'after'): string {
  return `[...document.querySelectorAll('.toolbar-tabbar-${side} [data-name]')].map((button) => button.dataset.name)`;
}

function shownIn(side: 'before' | 'after'): string {
  return `(() => {
    const root = document.querySelector('.toolbar-tabbar-${side}');
    if (!root) return [];
    const spacers = ${JSON.stringify(SPACER_NAMES)};
    const shown = (element) => {
      for (let node = element; node && node !== root.parentElement; node = node.parentElement) {
        if (getComputedStyle(node).display === 'none') return false;
      }
      const box = element.getBoundingClientRect();
      return box.width > 0 && box.height > 0;
    };
    const groups = [];
    return [...root.querySelectorAll('[data-name]')]
      .filter((button) => !spacers.includes(button.dataset.name) && shown(button))
      .map((button) => {
        const wrapper = button.closest('.button-toolbar') ?? button;
        const group = button.closest('.tabbar-nested-buttons');
        if (group) {
          if (!groups.includes(group)) groups.push(group);
          return button.dataset.name + '@group' + groups.indexOf(group);
        }
        const wide = wrapper.getBoundingClientRect().width >= root.getBoundingClientRect().width * ${WIDE_SHARE};
        return button.dataset.name + (wide ? '@row' : '@alone');
      });
  })()`;
}

/**
 * Reads and writes the two toolbar lists of a lab Vivaldi and describes what the tab bar shows.
 */
export class Toolbars {
  #driver: Driver;

  /**
   * @param driver The lab driver.
   */
  constructor(driver: Driver) {
    this.#driver = driver;
  }

  /**
   * Waits for the toolbars to exist.
   */
  public async ready(): Promise<void> {
    await this.#driver.waitFor(`document.querySelector('.toolbar-tabbar-before') && document.querySelector('.toolbar-tabbar-after')`);
  }

  /**
   * @returns The two lists as Vivaldi stores them.
   */
  public async read(): Promise<ToolbarLists> {
    return { before: await this.#readList(BEFORE), after: await this.#readList(AFTER) };
  }

  /**
   * Writes both lists, the top one first, and waits until the buttons in the DOM follow them.
   *
   * @param lists The lists to write.
   */
  public async write(lists: ToolbarLists): Promise<void> {
    await this.#driver.evaluate(this.#setExpression(BEFORE, lists.before));
    await this.#driver.evaluate(this.#setExpression(AFTER, lists.after));
    await this.waitFor(lists);
  }

  /**
   * Waits until the buttons in each toolbar are exactly the given lists; polls, never sleeps.
   *
   * @param lists The expected lists.
   */
  public async waitFor(lists: ToolbarLists): Promise<void> {
    const want = JSON.stringify([lists.before, lists.after]);
    await this.#driver.waitFor(`JSON.stringify([${namesIn('before')}, ${namesIn('after')}]) === ${quoteForJavaScriptSource(want)}`);
  }

  /**
   * @returns The visible buttons of each toolbar in DOM order, as `Name@row`, `Name@groupN` or
   * `Name@alone`; spacers are left out, and a hidden button is left out although its name stays in the DOM.
   */
  public async shown(): Promise<ShownToolbars> {
    return this.#driver.evaluate<ShownToolbars>(`({ before: ${shownIn('before')}, after: ${shownIn('after')} })`);
  }

  /**
   * Goes back to Still water when the service exists, then writes the given lists.
   *
   * @param lists The lists to leave in Vivaldi.
   */
  public async restore(lists: ToolbarLists): Promise<void> {
    await this.choose('still-water').catch(() => undefined);
    await this.write(lists);
  }

  /**
   * Chooses a wave through the service the module publishes, as the settings page does.
   *
   * @param wave The wave id.
   * @throws {Error} When the module publishes no service.
   */
  public async choose(wave: string): Promise<void> {
    await this.#driver.evaluate(`(async () => {
      const service = globalThis[Symbol.for(${JSON.stringify(WAVES_KEY)})];
      if (!service) throw new Error('the toolbar waves service is not published');
      await service.choose(${JSON.stringify(wave)}, { confirmed: true });
      return true;
    })()`);
  }

  /**
   * @returns The value of the wave attribute on the body, or null.
   */
  public async marker(): Promise<string | null> {
    return this.#driver.evaluate<string | null>(`document.body.getAttribute(${JSON.stringify(WAVE_ATTRIBUTE)})`);
  }

  /**
   * @param path Preference path.
   * @returns The stored list.
   */
  async #readList(path: string): Promise<string[]> {
    return this.#driver.evaluate<string[]>(
      `new Promise((resolve) => vivaldi.prefs.get(${quoteForJavaScriptSource(path)}, (result) => resolve(result.value)))`,
    );
  }

  #setExpression(path: string, value: string[]): string {
    return `(() => { vivaldi.prefs.set({ path: ${quoteForJavaScriptSource(path)}, value: JSON.parse(${quoteForJavaScriptSource(JSON.stringify(value))}) }); return true; })()`;
  }
}

/**
 * Chooses a wave and Still water, edits the lists, chooses Still water again and checks that the edit stays.
 *
 * @param driver The lab driver.
 * @param edited The lists the user leaves in Vivaldi after Still water.
 */
export async function expectEditsKept(driver: Driver, edited: ToolbarLists): Promise<void> {
  const toolbars = new Toolbars(driver);
  await toolbars.ready();
  const original = await toolbars.read();
  try {
    await toolbars.choose('swell');
    await toolbars.choose('still-water');
    await toolbars.waitFor(original);
    await toolbars.write(edited);
    await toolbars.choose('still-water');
    await driver.evaluate(`new Promise((resolve) => setTimeout(resolve, ${EDIT_SETTLE_MS}))`);
    const read = await toolbars.read();
    if (JSON.stringify(read) !== JSON.stringify(edited)) {
      throw new Error(`still water left ${JSON.stringify(read)}, the edited lists were ${JSON.stringify(edited)}`);
    }
  } finally {
    await toolbars.restore(original);
  }
}

function withoutShape(name: string): string {
  return name.replace(/@(row|alone)$/, '');
}

/**
 * Chooses a wave through the service, checks the lists, the body marker and what the tab bar shows with the
 * payload's styles, then goes back to Still water and puts the original lists back.
 *
 * @param driver The lab driver.
 * @param wave The wave id.
 * @param lists The wave's lists.
 * @param expected The visible buttons expected in each toolbar; `shape: false` compares names and order only.
 */
export async function expectShown(
  driver: Driver,
  wave: string,
  lists: ToolbarLists,
  expected: ShownToolbars & { shape?: boolean },
): Promise<void> {
  const toolbars = new Toolbars(driver);
  await toolbars.ready();
  const original = await toolbars.read();
  try {
    await toolbars.choose(wave);
    await toolbars.waitFor(lists);
    const read = await toolbars.read();
    if (JSON.stringify(read) !== JSON.stringify(lists)) {
      throw new Error(`the lists are ${JSON.stringify(read)}, expected ${JSON.stringify(lists)}`);
    }
    const marker = await toolbars.marker();
    if (marker !== wave) {
      throw new Error(`the body marker is ${JSON.stringify(marker)}, not ${JSON.stringify(wave)}`);
    }
    const shown = await toolbars.shown();
    const { shape = true, ...names } = expected;
    const compared = shape
      ? shown
      : { before: shown.before.map(withoutShape), after: shown.after.map(withoutShape) };
    if (JSON.stringify(compared) !== JSON.stringify(names)) {
      throw new Error(`expected ${JSON.stringify(expected)}, the tab bar shows ${JSON.stringify(shown)}`);
    }
  } finally {
    await toolbars.restore(original);
  }
}
