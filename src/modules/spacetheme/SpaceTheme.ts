import { Module } from '../../core/boot/Module.js';
import type { ModuleContext } from '../../core/boot/Module.js';
import { DomQuery } from '../../core/dom/DomQuery.js';
import type { FrameTiming } from '../../core/support/FrameTask.js';
import type { ActiveWorkspace } from '../../core/workspaces/ActiveWorkspace.js';
import { SidebarColors } from '../../shared/look/SidebarColors.js';
import type { SpaceColor } from '../../shared/look/SpaceColor.js';
import { SpaceColorStore } from '../../shared/look/SpaceColorStore.js';
import type { SpaceColorEvent } from '../../shared/look/SpaceColorStore.js';
import { SpaceMenuItems } from '../../shared/spaces/SpaceMenuItems.js';
import { ColorFade } from './ColorFade.js';
import { SpacePalette } from './SpacePalette.js';
import { ThemeEditor } from './ThemeEditor.js';
import { ThemePanel } from './ThemePanel.js';
import { ThemeScheme } from './ThemeScheme.js';

interface Parts {
  context: ModuleContext;
  browser: HTMLElement;
  colors: SidebarColors;
  store: SpaceColorStore;
  scheme: ThemeScheme;
  fade: ColorFade;
  active: ActiveWorkspace;
}

const MENU_LABEL = 'Edit Theme Color…';
const HEADER_SELECTOR = '[data-vivarcdi-space-header]';
const LOOK_MODULE = 'sidebar-look';

export class SpaceTheme extends Module {
  public static override id = 'space-theme';

  #timing: FrameTiming | undefined;
  #stops: Array<() => void> = [];
  #panel: ThemePanel | null = null;
  #draft: SpaceColor | null = null;

  /**
   * @param timing Frame scheduling functions, replaceable in tests.
   */
  constructor(timing?: FrameTiming) {
    super();
    this.#timing = timing;
  }

  /**
   * Gives each workspace a color of its own, as the spaces of Arc: "Edit Theme Color…" in the menu
   * of the space header opens a panel, and the color follows the workspace on screen. A workspace
   * without a color shows the palette of the sidebar look, which this module needs.
   *
   * @param context What the module may use.
   */
  public override async start(context: ModuleContext): Promise<void> {
    const { document, selectors, storage, tabs, activeWorkspace: active, modules, logger } = context;
    if (modules[LOOK_MODULE]?.enabled !== true || !tabs.available) {
      logger.warn('the colors of the workspaces need the sidebar look and chrome.tabs: they are off');
      return;
    }
    const browser = DomQuery.require(document, selectors.get('browser'));
    const parts: Parts = {
      context,
      browser,
      colors: SidebarColors.of(document, browser),
      store: SpaceColorStore.of(storage, logger),
      scheme: new ThemeScheme(browser, selectors.get('themeDark'), this.#timing),
      fade: new ColorFade(document, browser),
      active,
    };
    await active.start();
    this.#paint(parts);
    this.#follow(parts);
  }

  /**
   * Shows the palette of the sidebar look again and removes the panel, the menu entry and every
   * listener. The stored colors stay.
   */
  public override stop(): void {
    this.#panel?.close();
    this.#stops.reverse().forEach((stop) => stop());
    this.#stops = [];
  }

  #follow(parts: Parts): void {
    const { context, colors, store, scheme, fade, active } = parts;
    scheme.start(() => this.#paint(parts));
    this.#stops.push(
      () => colors.setOverride(null),
      () => fade.stop(),
      () => scheme.stop(),
      active.onChange(() => this.#switch(parts)),
      store.onChange((event) => this.#changed(parts, event)),
      SpaceMenuItems.of(context.document).add(() => [{ label: MENU_LABEL, run: (): void => this.#open(parts) }]),
    );
  }

  #paint({ colors, store, scheme, active }: Parts): void {
    const color = this.#draft ?? store.get(active.current);
    colors.setOverride(color === undefined ? null : SpacePalette.from(color, scheme.dark));
  }

  #switch(parts: Parts): void {
    this.#panel?.close();
    const { colors, fade } = parts;
    const old = colors.shown;
    this.#paint(parts);
    const { shown } = colors;
    if (old !== null && shown !== null && JSON.stringify(old) !== JSON.stringify(shown)) {
      fade.from(old, shown);
    }
  }

  #changed(parts: Parts, { workspace, fromSync }: SpaceColorEvent): void {
    if (workspace !== parts.active.current) {
      return;
    }
    if (fromSync) {
      this.#panel?.close();
    }
    this.#draft = null;
    this.#paint(parts);
  }

  #open(parts: Parts): void {
    this.#panel?.close();
    try {
      this.#show(parts);
    } catch (error) {
      this.#panel?.close();
      parts.context.logger.warn('the color of the workspace cannot be edited', error);
    }
  }

  #show(parts: Parts): void {
    const { context, browser, colors, store, active } = parts;
    const { document, selectors } = context;
    if (colors.base === null) {
      return;
    }
    const preview = (color: SpaceColor): void => {
      this.#draft = color;
      this.#paint(parts);
    };
    const editor = new ThemeEditor({ workspace: active.current, store, look: colors.base, preview, ...(this.#timing === undefined ? {} : { timing: this.#timing }) });
    const bar = DomQuery.require(document, selectors.get('tabBar')).getBoundingClientRect();
    const row = document.querySelector(HEADER_SELECTOR)?.getBoundingClientRect() ?? bar;
    this.#panel = new ThemePanel(document, editor, () => this.#closed());
    this.#panel.open(browser, { row, bar });
  }

  #closed(): void {
    this.#panel = null;
    this.#draft = null;
  }
}
