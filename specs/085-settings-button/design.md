# 085 A VivArcDi Settings button in the panel bar: design

| | |
|---|---|
| Status | Approved |
| Spec | [spec.md](spec.md) |
| Approved | Tore, 2026-12-02 (in chat) |
| Amended | Tore, 2026-12-02 (in chat, after the lab): the anchor is the panel bar's icon toolbar (`#panels #switch .toolbar-panel`, 40 px) and the row is 26 + 2 + 12 px; AC-19 reads the toolbar |
| Amended | Tore, 2026-12-06 (in chat): AC-22 passes when the lab does not rebuild the panel bar (Q-5) |
| Amended | 2026-12-26: the popover is placed again when its message changes ([amendment](spec.md#amendment-of-2026-12-26-the-confirmation-stays-inside-the-window), FR-16, FR-17) |
| Covers | The whole spec: FR-1 to FR-15 and AC-1 to AC-23, with the four answers Q-1 to Q-4 and the decisions listed below. Implementation may start |

VivArcDi Settings gets a visible entry point in Vivaldi's panel bar without a new module, without a
second way to create a tab, and without importing the toolbar-waves module. The design follows the
spec's [Design direction](spec.md#design-direction) and settles the details the spec left to it.

## Approach

The existing `settings-page` module already owns the opener and the window side of the page's
bridges. It gains one collaborator, `SettingsButton`, which draws the container in the panel bar,
keeps it there with `KeptElement`, and owns the main button, the caret and the icon. The popover is a
second collaborator, `WavePicker`, created by `SettingsButton`; it draws the four waves, the
confirmation and the footer entry, and calls the published waves service.

```text
#panels #switch .toolbar-panel ── KeptElement ──> [data-vivarcdi-settings-button]
                              ├── button[data-vivarcdi-settings-open]  ── click/Enter/Space ──> SettingsOpener ──> chrome.tabs.create
                              └── button[data-vivarcdi-settings-caret] ── click ──> WavePicker
                                                                                      │
document.body ── [data-vivarcdi-wave-popover] ─────────────────────────────────────────┤
                                                                                      ├── waves.service.waves / current / needsConfirmation
                                                                                      └── choose(id, { confirmed })
```

The service is read from `globalThis[Symbol.for('vivarcdi.waves')]`, the same object the window's
`WavesBridge` already reads (`src/modules/settingspage/WavesBridge.ts:9,49`). No file under
`src/modules/settingspage/` imports `src/modules/toolbarwaves/`.

### Rejected alternatives

- **A new module `settings-button`.** It would have to duplicate the opener or import the
  `settings-page` module, which [034](../034-module-boundaries/spec.md) forbids. The page module is
  the one that opens the page, so the button belongs to it.
- **Importing `WaveIcons.ts` and the wave data from `modules/toolbarwaves`.** Two modules would depend
  on another module's internals and the layer rule would fail. The published service already carries
  `id`, `name`, `italianName`, `icon` and `preview` per wave (`src/modules/settingspage/bridge/WavesProtocol.ts:15-21`).
- **A section inside `chrome://settings`.** Not feasible (spec Summary).
- **Rendering the popover inside `#panels`.** The panel bar is a narrow, scrolling strip; a popover
  there would be clipped or push the bar. It is appended to `document.body` and positioned with
  `position: fixed`, so no Vivaldi container clips it or takes it away.
- **Following the panel bar with a `MutationObserver` on the bar itself.** The incident of 2026-11-11
  shows that Vivaldi can replace the container and leave the observer on a detached node. The design
  watches `#browser` through `KeptElement`, which looks the parent up again on every check.

## Decisions taken by the design

| Topic | Decision |
|---|---|
| Option | `settings-page` gains `button: Option.boolean(true)`; `config.json` gains `"button": true`. With `false`, `SettingsPage.start` creates no `SettingsButton` and the shortcut stays |
| Focus restore | "The button" in AC-12 and Q-3 is read as the main button (`data-vivarcdi-settings-open`), the control the spec names "the button"; the caret is a separate control one Tab away. Escape, an outside click and a successful choice return focus there |
| Clicks after a choice | A successful choice closes the popover and restores focus; a refusal or a failure keeps it open with the message, like the page's status line (Q-3) |
| Popover host | `document.body`, `position: fixed`, z-index `$settings-button-layer`. The popover is removed on close, so the DOM holds no hidden copy |
| Popover place | To the right of the main button, vertically centered, with 8 px between the button and the popover; when it does not fit on the right it opens on the left; both edges are clamped inside the window (Q-2) |
| Popover message | One method of `WavePicker` writes the confirmation and the message of a refused choice and places the popover again with the same rule. The confirmation button ignores a click whose `detail` is above 1; a key press gives 0 (FR-16, FR-17) |
| Caret | Its own `button`, always in the tab order, `opacity: 0` until the container is hovered or contains focus; `aria-label` "Choose a toolbar wave", `aria-haspopup="dialog"`, `aria-expanded` (Q-1) |
| Neutral mark | `NEUTRAL_MARK` in `SettingsButtonIcons.ts`: one flat horizontal wave line, `currentColor`, no second line; distinct from Still water's two lines (Q-4) |
| Preview | The page's `PreviewDrawing` moves to `src/modules/settingspage/bridge/PreviewDrawing.ts`; the page's file re-exports it, and the popover imports the bridge class. One drawing, the same three marks, the page imports the module's bridge, and no module imports another |
| Confirmation texts | `CONFIRM_TEXT` and `CONFIRM_BUTTON` move to `src/modules/settingspage/bridge/WavesProtocol.ts`; `WavesSection.ts` imports them and keeps exporting `CONFIRM_TEXT`. The popover and the page say the same words |
| Service absent | No warning: a disabled or private-window `toolbar-waves` is a normal state. The caret is not created, the container carries `data-vivarcdi-waves="unavailable"` and a hidden reason, and the main button still opens the page (AC-11) |
| Enter and Space | The main button and the caret are native `button`s. `SettingsButton` also handles `keydown` on the main button for Enter and Space with `preventDefault`, so exactly one open happens even if a browser or framework swallows the synthesized click; the caret keeps its native activation |
| Module start order | `ToolbarWaves` is registered before `SettingsPage` (`src/modules/index.ts:20,31`), so the service is published when `SettingsPage.start` runs. If it is not, the button shows the neutral mark and no caret for that window; a later publication is not followed |

## Components

### `src/modules/settingspage/` (changed and new)

| File | Role | Pattern |
|---|---|---|
| `SettingsPage.ts` (changed) | `start` creates `SettingsButton` when `options.button`; `stop` stops it. The shortcut and the bridges are unchanged | Composer |
| `SettingsPageOptions.ts` (changed) | Adds `button: Option.boolean(true)` to `SETTINGS_PAGE_OPTIONS` | Schema |
| `SettingsButton.ts` (new) | Owns the container, the main button, the caret, the icon, the `KeptElement` and the service subscription; opens the page; tells the picker the current wave | Facade |
| `WavePicker.ts` (new) | Owns the popover: rows, preview, check, confirmation, footer entry, keyboard, outside click and positioning | Popover object |
| `SettingsButtonIcons.ts` (new) | `NEUTRAL_MARK`, `CARET_MARK` and `CHECK_MARK` as inline SVG strings | Data |
| `WavesBridge.ts` (unchanged) | Already exports `WAVES_SERVICE_KEY` and the `WavesService` interface the button uses | Adapter |
| `bridge/PreviewDrawing.ts` (moved) | The preview drawing and its three attribute constants, moved from the page; the page's file re-exports it | Helper |

```ts
import type { FrameTiming } from '../../core/support/FrameTask.js';
import type { SubtreeWatcher } from '../../core/dom/KeptElement.js';
import type { SelectorCatalog } from '../../core/dom/SelectorCatalog.js';
import type { Logger } from '../../core/support/Logger.js';
import type { SettingsOpener } from './SettingsOpener.js';
import type { WavesService } from './WavesBridge.js';

export interface SettingsButtonDependencies {
  readonly document: Document;
  readonly selectors: SelectorCatalog;
  readonly opener: Pick<SettingsOpener, 'open'>;
  readonly logger: Logger;
  readonly waves?: () => WavesService | undefined;
  readonly popoverHost?: () => HTMLElement;
  readonly watch?: SubtreeWatcher;
  readonly timing?: FrameTiming;
}

export class SettingsButton {
  constructor(dependencies: SettingsButtonDependencies);
  public start(): boolean;
  public stop(): void;
}
```

- `waves` defaults to `() => Reflect.get(globalThis, WAVES_SERVICE_KEY) as WavesService | undefined`;
  `popoverHost` defaults to the document's `body`; `watch` and `timing` go to `KeptElement`.
- `start` asks the catalog for `panelBar`. Without it, one `warn` line
  `the settings button is off: the selector catalog has no "panelBar"` and `return false`; the payload
  continues (AC-16). With it, it builds the container and starts the `KeptElement` with
  `parent: () => document.querySelector(panelBar)` and a root from the catalog: the selector `browser`
  when the catalog has it, else the document itself. No Vivaldi selector is written as a literal.
- The container is `div[data-vivarcdi-settings-button]`. The main button is
  `button[data-vivarcdi-settings-open][type=button]` with `aria-label` and `title` "VivArcDi Settings";
  the icon is `span[data-vivarcdi-settings-icon][data-vivarcdi-wave-icon]`, its `innerHTML` the icon of
  the current wave or `NEUTRAL_MARK`, its `data-vivarcdi-wave-icon` the wave id or `neutral`.
- With a service, the caret `button[data-vivarcdi-settings-caret][type=button]` is appended after the
  main button and `WavePicker` is created. Without one, no caret is created; the container gets
  `data-vivarcdi-waves="unavailable"`, a `span[data-vivarcdi-settings-reason]` with the text
  `Toolbar waves are unavailable.` (visually hidden) gets the id `vivarcdi-settings-waves-reason`, and
  the main button's `aria-describedby` points to it.
- `start` subscribes once to `service.onChange`; every change calls `#showWave(current)`, which sets
  the icon and forwards the value to the picker. `stop` unsubscribes, stops the picker and the
  `KeptElement` (which removes the container).

```ts
export interface WavePickerDependencies {
  readonly document: Document;
  readonly service: WavesService;
  readonly anchor: HTMLElement;
  readonly caret: HTMLElement;
  readonly host: () => HTMLElement;
  readonly openSettings: () => void;
  readonly logger: Logger;
}

export class WavePicker {
  constructor(dependencies: WavePickerDependencies);
  public open(): void;
  public toggle(): void;
  public close(restoreFocus?: boolean): void;
  public setCurrent(current: string | null): void;
  public get isOpen(): boolean;
  public stop(): void;
}
```

- `open` draws the popover at `document.body` (or the injected host), positions it, sets
  `aria-expanded="true"` on the caret, attaches one `keydown` and one `pointerdown` listener on the
  document, and focuses the current row, else the first.
- `close(restoreFocus = true)` removes the popover, removes the listeners, sets
  `aria-expanded="false"` and, when asked, calls `anchor.focus()`.
- `stop` closes without focus.

### The popover

```html
<div data-vivarcdi-wave-popover role="dialog" aria-label="Toolbar waves" style="left: …; top: …">
  <div role="radiogroup" aria-label="Toolbar waves">
    <button data-vivarcdi-wave-row="still-water" role="radio" aria-checked="true" tabindex="0" type="button">
      <span data-vivarcdi-wave-row-icon aria-hidden="true"><svg …>…</svg></span>
      <span data-vivarcdi-wave-name>Specchio d'acqua</span>
      <span data-vivarcdi-wave-preview>…the shared drawing…</span>
      <span data-vivarcdi-wave-check aria-hidden="true"><svg …>…</svg></span>
    </button>
    <!-- ripple, swell, breaking-wave -->
  </div>
  <p data-vivarcdi-wave-status></p>
  <button data-vivarcdi-wave-open-settings type="button">Open VivArcDi Settings…</button>
</div>
```

- Rows come from `service.waves`, never sorted, so the order is the service's and the settings
  page's: Still water, Ripple, Swell, Breaking wave. The name is `italianName` (`Specchio d'acqua`,
  `Increspatura`, `Flutto`, `Cavallone`); the icon is `icon`; the preview is `preview` through the
  shared drawing.
- `aria-checked="true"` and `data-vivarcdi-wave-check` are on the current row only. The current row
  has `tabindex="0"`, the others `tabindex="-1"`; `setCurrent` swaps them and the check while the
  popover is open.
- The footer button calls `openSettings()` (the same `SettingsOpener`) and closes.
- Choosing a row: when `service.needsConfirmation(id)` is false, call
  `service.choose(id, { confirmed: false })`. When true, write `confirmTextOf(wave)` in
  `[data-vivarcdi-wave-status]` and append `button[data-vivarcdi-wave-confirm]` with
  `CONFIRM_BUTTON`; the rows stay; its click calls `service.choose(id, { confirmed: true })`.
- On success, close (focus returns to the main button). On an error, keep the popover open, write
  `error.message` when it is a non-empty string and `String(error)` otherwise in the status line, and
  log one `warn` `the wave could not be chosen`.
- Keys while open: `ArrowDown`/`ArrowUp` move focus to the next/previous row and wrap, `Escape`
  closes and restores focus; a row's Enter/Space is its native click. The rows are buttons, so no key
  text is hard-coded for activation.
- Outside click: a `pointerdown` whose target is not the popover, the caret or the anchor closes the
  popover and restores focus to the anchor, as Escape does; it never opens the page.
- Position: `const box = anchor.getBoundingClientRect()`; prefer
  `left = box.right + 8`, else `left = box.left - width - 8`; clamp `left` to
  `[8, innerWidth - width - 8]` and `top` to `[8, innerHeight - height - 8]`, with
  `top = box.top + box.height / 2 - height / 2`. Width and height are read with
  `getBoundingClientRect()` after the popover is in the DOM.

### Shared preview (`src/modules/settingspage/bridge/PreviewDrawing.ts`, moved)

The page's `src/settings/sections/PreviewDrawing.ts` moves here unchanged (`PreviewDrawing`,
`ROW_ATTRIBUTE`, `PAGE_ATTRIBUTE`, `ITEM_ATTRIBUTE`); it imports the `PreviewRow` and `PreviewShape`
types from the `WavesProtocol.ts` beside it. The old path becomes:

```ts
export { ITEM_ATTRIBUTE, PAGE_ATTRIBUTE, PreviewDrawing, ROW_ATTRIBUTE } from '../../modules/settingspage/bridge/PreviewDrawing.js';
```

`src/settings/sections/WavesSection.ts` and the existing settings tests keep their imports. The
popover imports `./bridge/PreviewDrawing.js`. The page imports the module's bridge, as it already
imports `WavesProtocol.ts` from it; no module imports another, so
[034](../034-module-boundaries/spec.md) holds.

### Confirmation texts (`bridge/WavesProtocol.ts`, changed)

```ts
export const CONFIRM_TEXT = 'Your toolbar buttons match no wave. Choosing a wave replaces them; VivArcDi keeps a copy.';
export const CONFIRM_LOSS_TEXT = 'Choosing this wave replaces your toolbar buttons, and your latest changes to them are lost.';
export const CONFIRM_BUTTON = 'Replace my buttons';
```

`src/settings/sections/WavesSection.ts` imports both and keeps `export { CONFIRM_TEXT };` for any
existing reader. `CONFIRM_ATTRIBUTE` stays in the section: it is the page's DOM mark, not a text.

### Selector and styles

- `src/selectors/8.1.json` gains `"panelBar": "#panels #switch .toolbar-panel"`, the icon toolbar
  measured on the lab (2026-12-02, 8.3.4191.52): `#panels` is a flex row and its `#switch` column
  holds that toolbar, so a child of `#panels` lands in a second column over the tab bar. The `8.1`
  catalog stands in for 8.3 through `SelectorCatalog.bestMatch`
  (`src/core/dom/SelectorCatalog.ts:48-53`). `_vivaldi.scss` already holds `$panels`, and the
  `VivaldiNames` mapping of `panels` still matches `panelAddButton`; no mapping change is needed.
- `src/styles/settings-button.scss`, added last in the `styles` list of `src/config.json`, uses
  `@use 'tokens' as *;`. Its Vivaldi name is `#{$panels}`; every color is a Vivaldi variable with a
  fallback (`--colorFg`, `--colorFgFaded`, `--colorBgIntense`, `--colorBorder`,
  `--colorHighlightBg`), so light and dark follow Vivaldi. New tokens in `_tokens.scss`:
  `$settings-button-size: 30px`,
  `$settings-button-main-width: 26px`, `$settings-button-gap: 2px`,
  `$settings-button-caret-width: 12px`, `$settings-button-popover-width: 240px`, `$settings-button-gap-window: 8px`, `$settings-button-layer: 95`.
- The container is a full-width row at the end of the icon toolbar; the main button is 26 px wide and
  30 px high with a 16 px glyph, the caret a 12 px-wide strip and the gap 2 px, so the row fits the
  toolbar's 40 px; `opacity: 0`, shown on `:hover`, `:focus-visible` and
  `:focus-within` of the container, with a visible focus ring. The popover is `position: fixed`,
  `width: $settings-button-popover-width`, a rounded card with a hairline and a shadow, rows as
  buttons with a hover tint, the check in `--colorHighlightBg`, the footer separated by a hairline.
  The status line uses `--colorFgFaded`; the reason span is clipped (not `display: none`, so it stays
  in the accessibility tree).

### Module wiring

```ts
public override start(context: ModuleContext<SettingsPageOptions>): void {
  const { document, selectors, tabs, notices, logger, options } = context;
  const opener = new SettingsOpener({ tabs, notices, logger, origin: document.location.origin });
  const pattern = this.#pattern(options.shortcut, context);
  this.#keys = new WindowKeys<'open'>(document, (event) => (pattern.matches(event) ? 'open' : null), () => void opener.open());
  this.#keys.attach();
  if (options.button) {
    this.#button = new SettingsButton({ document, selectors, opener, logger });
    this.#button.start();
  }
  this.#startBridge(context);
}
```

`stop` calls `this.#button?.stop()` and clears it. `src/config.json` gains `"button": true` in the
`settings-page` block, next to `shortcut`.

## Texts and log lines

| Text | Where |
|---|---|
| `VivArcDi Settings` | `aria-label` and `title` of the main button |
| `Choose a toolbar wave` | `aria-label` and `title` of the caret |
| `Toolbar waves` | `aria-label` of the popover and of its radiogroup |
| `Open VivArcDi Settings…` | footer button |
| `Your toolbar buttons match no wave. Choosing a wave replaces them; VivArcDi keeps a copy.` | `CONFIRM_TEXT` |
| `Choosing this wave replaces your toolbar buttons, and your latest changes to them are lost.` | `CONFIRM_LOSS_TEXT`, for Still water ([074](../074-toolbar-waves/design.md#still-water-says-what-it-loses)) |
| `Replace my buttons` | `CONFIRM_BUTTON` |
| `Toolbar waves are unavailable.` | hidden reason when the service is not published |
| `the settings button is off: the selector catalog has no "panelBar"` | one `warn` at start without the selector |
| `the wave could not be chosen` | one `warn` with the error; the popover shows its message |
| `could not open the VivArcDi Settings page` | the existing `SettingsOpener` warning; the button adds none |

## Tests

Every test name is the `auto:` text of its criterion, verbatim; every `live:` scenario carries its
criterion's name and `spec: '085'`. Each is written and seen red before the code.

| AC | Check | File |
|---|---|---|
| AC-1 | auto: `adds one settings button to the panel bar` | `tests/modules/settingspage/SettingsButton.test.ts` |
| AC-2 | auto: `puts the settings button back when Vivaldi replaces the panel bar` | same |
| AC-3 | auto: `opens the page through the settings opener from a click` | same |
| AC-4 | auto: `opens the page from the keyboard on enter and space` | same |
| AC-5 | auto: `reports a failed open with the existing notice` | same |
| AC-6 | auto: `shows the icon of the current wave and the neutral mark without one` | same |
| AC-7 | auto: `lists the four waves in order with the current one checked` | `tests/modules/settingspage/WavePicker.test.ts` |
| AC-8 | auto: `applies a wave through the service without a confirmation` | same |
| AC-9 | auto: `asks before replacing custom lists in the popover` | same |
| AC-10 | auto: `follows the current wave without a reload` | same |
| AC-11 | auto: `opens the page without the caret when the waves service is absent` | `SettingsButton.test.ts` |
| AC-12 | auto: `moves with the arrow keys, chooses with enter and closes on escape` | `WavePicker.test.ts` |
| AC-13 | auto: `an outside click closes the popover` | same |
| AC-14 | auto: `takes the button colors from Vivaldi's variables` | `tests/styles/settings-button.test.ts` |
| AC-15 | auto: `shows the caret on hover and focus and always to the keyboard` | same |
| AC-16 | auto: `draws no settings button without the panel bar selector` | `SettingsButton.test.ts` |
| AC-17 | auto: `reads the waves service without importing its module` | `tests/structure/SettingsButtonImports.test.ts` |
| AC-18 | auto: `draws no settings button when its option is off` | `tests/modules/settingspage/SettingsPage.test.ts` |
| AC-19 | live: `the panel bar shows the VivArcDi settings button` | `tests/live/scenarios/the-panel-bar-shows-the-vivarcdi-settings-button.live.ts` |
| AC-20 | live: `the panel bar button opens the VivArcDi Settings page` | `tests/live/scenarios/the-panel-bar-button-opens-the-vivarcdi-settings-page.live.ts` |
| AC-21 | live: `the caret applies a wave from the panel bar` | `tests/live/scenarios/the-caret-applies-a-wave-from-the-panel-bar.live.ts` |
| AC-22 | live: `the settings button survives a panel bar rebuild` | `tests/live/scenarios/the-settings-button-survives-a-panel-bar-rebuild.live.ts` |
| AC-23 | manual | the Italian checklist of T6 |

**Fakes.** `SettingsButton.test.ts` builds a `DomDocument` (`tests/core/dom.ts`) with a `#panels > #switch > .toolbar-panel`
node attached to its parent, a `SelectorCatalog({ panelBar: '#panels #switch .toolbar-panel', browser: '#browser' }, 'test')`,
a fake opener recording `open`, a `Logger` over `SilentSink`, and a wave host as a function returning a
fake service. A fake `SubtreeWatcher` keeps the callback, so the test replaces the `#panels` node and
calls it; a `FrameTiming` runs the task synchronously. `WavePicker.test.ts` passes a `DomNode` as the
popover host and the anchor, sets `document.defaultView = { innerWidth: 1200, innerHeight: 800 }`, and
reads the marks above. The fake service records `choose` calls and can return a confirmation flag and
an error. The existing `SettingsPage.test.ts` fixture (`setUp`) gains a `SelectorCatalog` with
`panelBar` and `browser`, so the default `button: true` starts a real `SettingsButton`, and stubs
`MutationObserver` for its `KeptElement` as `TodayArchive.test.ts` does; its existing test names
stay.

**Not unit-tested:** the visual placement of the popover (no pixel layout in the fake); AC-21 reads
the popover's box against the button and the window on the lab. AC-22 changes the layout and asserts that
the button is in the panel bar, whether or not Vivaldi replaced it; the scenario's comment says that the
lab does not rebuild the bar, and AC-2 stays the proof (Q-5).

## Risks

- **The button may not sit at the bottom.** The lab of 2026-12-02 showed `#panels` is a flex row and
  the button hangs in the `#switch .toolbar-panel` column; whether that toolbar pushes its last child
  down without a spacer is still unmeasured. AC-19 reads the position; a spacer or margin is a
  style-only change.
- **A rebuild may not happen on a layout change in the lab.** AC-22 passes if the `#panels` node is the same (measured on 2026-12-06, Q-5); the spec already accepts
  that AC-2 remains the proof.
- **The popover may be clipped or off-window** for an unusual panel bar position or a narrow window.
  The left fallback and the clamps cover the geometry; AC-21 reads the result. A Vivaldi container
  with a `transform` would change the containing block of `position: fixed`; the popover is a child of
  `body`, which Vivaldi does not transform, so the risk is low.
- **The service may be published after the module starts.** The registry order makes `ToolbarWaves`
  run first; if a later change reorders it, the button shows the neutral mark and no caret for that
  window. The alternative (polling) is rejected by NFR-2.
- **The wave icons arrive as strings through the service.** They are VivArcDi's own SVG, set with
  `innerHTML`; no user data reaches it. A future service that serves foreign strings would need a
  different sink.
- **The confirmation is duplicated in behavior** between the page and the popover; the texts and the
  `choose` contract are one, the two widgets stay separate (the page's cards and the popover's rows).
  A later change to the words is one constant; a later change to the step itself must touch both
  widgets.

## Open questions

None. Two readings of the approved spec are recorded above and do not change behavior: "the button"
of AC-12 and Q-3 is the main button, and the service is read once at start, not polled.
