# 075 VivArcDi Settings: design

| | |
|---|---|
| Status | Approved |
| Spec | [spec.md](spec.md) |
| Amended | 2026-11-29, confirmed by Tore; T20b added 2026-11-29: see [Amendment](#amendment-of-2026-11-29) and [commands](#amendment-commands) |
| Amendment Q-13 | Design approved by Tore, 2026-12-05: see [Amendment Q-13](#amendment-q-13-the-shortcut-in-web-pages) |

## Approach

The page is option B of Q-1: a document of our own, `vivarcdi/settings/settings.html`, opened as a normal tab
at `chrome-extension://<id>/vivarcdi/settings/settings.html`. Vivaldi's own shipped pages open this way and
have `chrome.storage` and `vivaldi.prefs`; adding a section to `chrome://settings/` is out (no
`vivaldi.prefs` there, `executeScript` refused or unreliable). Five pieces.

**The file reaches the install (Proof 1, AC-19).** `src/settings/settings.html` is a static file.
`AssetCopier` in `scripts/build.mjs` (line 167) keeps only paths ending in `.json`; it also keeps
`.html`. `ScriptBuilder` already compiles every `.ts` under `src/` to an ES module in `dist/`, so
`src/settings/main.ts` becomes `dist/settings/main.js` and the page loads it with
`<script type="module" src="main.js">`, with no inline script. `PayloadDeployer.deploy` copies the
whole `dist/` with `copytree`, so it needs no change; a test proves it (AC-19).

**The page opens with its own scripts (Proof 2, AC-21).** `main.ts` builds a `SettingsApp` over the
same `PersistentStorage` and `BrowserPrefs` classes the window uses, reads `chrome` and `vivaldi`
from the page's own globals, and shows the sections of the registry. Whether those globals exist in
a page of ours is unproven until Tore's check (AC-21). `main.ts` therefore starts by testing for
`chrome.storage` and `vivaldi.prefs` and, when either is missing, draws one message with the console
line instead of the sections (the graceful failure of FR-10 seen from the page).

**Sections are a registry.** `SettingsSection` is an interface; `SettingsRegistry` holds them in
registration order; `SettingsApp` draws the navigation and the content from it, in a `try` per
section (AC-4). The four sections are registered by `main.ts`; a module adds one with an optional
static `settingsSection` read by the registry builder in `src/modules/index.ts`, not by the page.
The page cannot import the window's modules at runtime, so a module section is a small file under
`src/settings/sections/` that the module names, not code that runs in the window.

**Choices live in `chrome.storage.local`.** One versioned key, `vivarcdi.settings` (037), holds
`{ waves: string, modules: Record<string, boolean> }`. The page writes it with `save` (041); the
window reads it at boot over `config.json` (`SettingsOverrides`, below) and follows
`chrome.storage.onChanged` for the wave layout, which applies without a restart. Module switches
apply at the next start: a module cannot be unmounted safely mid-session by this spec. The theme is
not stored by us: the Themes section reads `vivaldi.themes.current` with `vivaldi.prefs` and writes it
only if `prefs.set` is accepted (Q-3), else it marks the current theme and shows `theme apply`.

**The window opens the page.** A module `settings-page` (`src/modules/settingspage/`) registers one
shortcut through `WindowKeys` (014) and calls `tabs.create` with the URL built from
`document.location.origin`. The boot notice of 039 gets an `onClick` that does the same
(`Notices.show` gains an optional `onClick` passed to `Toast.show`, which already has it).

```text
window.html: SettingsPageModule ──shortcut / notice click──▶ chrome.tabs.create(.../vivarcdi/settings/settings.html)
                                                                      │
vivarcdi/settings/settings.html ─ main.ts ─ SettingsApp ─ SettingsRegistry ─ sections ─▶ chrome.storage.local
                                                                      └──────────▶ vivaldi.prefs (theme)
window.html: SettingsOverrides ◀── chrome.storage.onChanged / boot read ◀── vivarcdi.settings
```

### Rejected alternatives

- **A section in `chrome://settings/`:** no `vivaldi.prefs`, `chrome.scripting.executeScript` refused,
  `webview.executeScript` only for one URL form (spike of 2026-11-28).
- **Writing `config.json` from the page:** it is fetched read-only and a reinstall overwrites it (Q-3).
- **One bundle for the page (IIFE like `src/page/`):** page scripts are for web pages that cannot
  import our modules; a page of our own can, so `PersistentStorage` and the `SettingsRegistry` are
  shared as they are.
- **A key per choice:** one key keeps one version and one upgrade path (037).

## Components

### The page (`src/settings/`, new, built into `dist/settings/`)

| File | Role | Pattern |
|---|---|---|
| `settings.html` | The shell: `<link>` to `../styles/settings-page.css`, a `nav`, a `main`, `<script type="module" src="main.js">`; no inline script or style | Static asset |
| `main.ts` | Tests for `chrome.storage` and `vivaldi.prefs`, opens the storage, builds the registry, starts `SettingsApp` | Composition root |
| `SettingsSection.ts` | `interface SettingsSection { readonly id: string; readonly title: string; readonly description: string; render(host: HTMLElement, services: SettingsServices): void }` | Strategy |
| `SettingsRegistry.ts` | `register(section)`, `sections()`; a second section with the same id is refused with a warning | Registry |
| `SettingsApp.ts` | Draws navigation and content; calls `render` in a `try` per section; logs `VivArcDi:settings section "<id>" failed` | Facade |
| `SettingsServices.ts` | `{ choices: SettingsChoices; prefs: BrowserPrefs; diagnostic: DiagnosticSource; priv: boolean; logger: Logger }` | Dependency injection |
| `SettingsChoices.ts` | `read(): Promise<StoredChoices>`, `set(patch): Promise<SaveOutcome>` over `vivarcdi.settings` with a `StoredFormat`; `set` resolves `memory` without writing when `priv` is true | Repository |
| `widgets/CardGroup.ts` | `render(host, cards: Card[], chosen: string, onChoose)`; one `button` per card with the preview, the name and a check mark on the chosen one only | Widget |
| `widgets/CheckboxRow.ts` | Superseded by `SwitchRow` (see Amendment); the file is replaced by T20 | Widget |
| `WindowPrefsClient.ts` | Page side: `get(key)`, `set(key, value)` over `chrome.runtime` messages, an error name from the bridge becomes a typed error | Proxy |
| `sections/WorkspaceIconOption.ts` | The checkbox of the Tab bar section: `SwitchRow` (was `CheckboxRow`) with the label, the italic explanation and the reason when disabled; on means `show_name` is `false`; disabled when private, or the client reports `unavailable` | Section part |
| `sections/WavesSection.ts` | The four cards, in the order Still water, Ripple, Swell, Breaking wave, from `WavesClient` | Section |
| `WavesClient.ts` | Page side of the bridge: `waves()`, `current()`, `needsConfirmation(id)`, `choose(id, { confirmed })`, `onChange(listener)` over `chrome.runtime` messages | Proxy |
| `sections/ThemesSection.ts` | The five themes of 051 as cards; marks `vivaldi.themes.current` | Section |
| `sections/FeaturesSection.ts` | One `SwitchRow` per module of `config.json` (was `CheckboxRow`), with a `FeatureIcon` | Section |
| `sections/TroubleshootingSection.ts` | The diagnostic in a `pre`, a **Copy** button, a **Report a problem** link | Section |

`WavesSection` consumes 074's service, published by the window as
`globalThis[Symbol.for('vivarcdi.waves')]` with `{ waves, current, needsConfirmation, choose,
onChange }` (074 design, Module). The wave ids are `still-water`, `ripple`, `swell`, `breaking-wave`,
in this order; each wave carries `id`, `name`, `italianName`, `icon` and `lists`. The layout marker is
the attribute `data-vivarcdi-wave` on the window's `body`, which 074 writes and AC-9 reads.

**The page is another document.** The service lives in `window.html`'s globals, which the page
cannot read, and the page has no `window.opener` (`tabs.create` gives none), so there is no
`postMessage`. 075 owns a bridge over `chrome.runtime` only (spike of 2026-11-28, proxy pages of the
same origin: `chrome.runtime.sendMessage` both ways and `chrome.runtime.connect` from the page to the
window work, with the reply and a long-lived port). Requests are `chrome.runtime.sendMessage`; changes
are pushed through one port the page opens with `chrome.runtime.connect({ name: 'vivarcdi-settings' })`
and the window keeps in a set. In the window, `WavesBridge` (`src/modules/settingspage/`) answers
messages `{ vivarcdi: 'waves', call: 'list' | 'current' | 'needsConfirmation' | 'choose', ... }` from
the service and posts `{ vivarcdi: 'waves-changed', current }` on the ports at each `onChange`; in the page, `WavesClient` (`src/settings/WavesClient.ts`) gives the same five names back
as promises and an `onChange` (a listener on its port). `WavesSection` uses only the client's shape, so tests give it a fake
client. A `choose` that 074 refuses (`needsConfirmation` without `confirmed`) comes back as an error
that the section shows as a confirmation step. When the service is not published (074's FR-9, the
module off), the bridge answers `unavailable` and the section is not drawn.

**Window preferences.** The page needs one more thing from the window: Vivaldi's preferences, which
only the window's side reliably holds (`BrowserPrefs.set({path, value})` exists since 074 T4). The
same envelope serves it: `{ vivarcdi: 'window-prefs', call: 'get' | 'set', key, value? }`.
`WindowPrefsBridge` (`src/modules/settingspage/`, next to `WavesBridge`) answers it through
`BrowserPrefs`, after three checks in this order: the key is on `WINDOW_PREF_KEYS` (today
`['vivaldi.workspaces.button.show_name']`), the window is not private for a `set`, and `prefs.available`
and `canSet` hold; each failure answers `{ error: 'refused' | 'private' | 'unavailable' }` and logs one
`warn`. `WindowPrefsClient` (`src/settings/`) gives `get(key)` and `set(key, value)` back as
promises. `WavesBridge` and `WindowPrefsBridge` register on one listener that routes by `vivarcdi`, so
the window has one `onMessage` handler. The option never calls the waves service and the waves
never read the preference (AC-25).

The spike also showed that a page of the same origin has `vivaldi.prefs.get` and `set` itself; the page
still goes through the bridge for the preference, because the allow-list and the private-window check
live in one place, the window.

**What 075 requires of 074.** One thing the 074 design lacks: `Wave` also carries
`preview: PreviewShape`, as 074's FR-10 and spec already say ("id, English name, Italian name, icon,
preview"). The shape measured from Vivaldi's tab bar, JSON-safe so it crosses the bridge. 074's design
still shows `{ rows }` at the time of writing; 075 uses `{ before, after }`, as agreed with Tore, and
this is a dependency: when 074's design lands with the same shape, nothing here changes, otherwise
this section is the one to update:

```ts
export interface PreviewShape {
  readonly before: readonly PreviewRow[];
  readonly after: readonly PreviewRow[];
}

export interface PreviewRow {
  readonly kind: 'row' | 'group' | 'spacer';
  readonly width: 'full' | 'fit';
  readonly items: number;
}
```

Full-width rows for Workspace and NewTab, a horizontal group for the small buttons, flexible
spacers. `before` holds the rows above the tab strip and `after` the rows below it. `PreviewDrawing`
draws `before`, then a block that stands for the page area, then `after`, so the card shows where each
button sits relative to the tabs (AC-20). Both `icon` and `preview` must survive `JSON`; `choose`
errors must have a readable `message`. Until 074 ships, a fake client serves the tests and `main.ts`
does not register the section.

### The window (`src/modules/settingspage/`, new)

| File | Role |
|---|---|
| `SettingsPage.ts` | `Module`, `id = 'settings-page'`, `privateWindows = 'allowed'` (it stores nothing, the page enforces AC-15). `start` attaches a `WindowKeys` for the shortcut; `stop` detaches |
| `SettingsOpener.ts` | `open(): Promise<void>`: `tabs.create({ url: \`${origin}/vivarcdi/settings/settings.html\` })`; if `tabs.available` is false or `create` rejects, one `warn` and the notice `VivArcDi Settings cannot be opened` (AC-16) |
| `WavesBridge.ts` | Window side of the bridge: reads `globalThis[Symbol.for('vivarcdi.waves')]` per call, answers messages, posts changes, answers `unavailable` without the service | Adapter |
| `WindowPrefsBridge.ts` | Window side of the window-preferences channel: allow-list `WINDOW_PREF_KEYS`, private-window and availability checks, `get` and `set` over `BrowserPrefs` | Adapter with a guard |
| `SettingsOverrides.ts` | At boot reads `vivarcdi.settings` and returns `config.modules` with each `enabled` replaced by the stored boolean; ignored with a warning when the value is unreadable (036, 037) |

Option `shortcut` of `settings-page` in `src/config.json`, a string with the default `Mod+Alt+,`, and the user changes it by editing the option (schema of 036; an invalid value falls back to the default with a warning). The combination is free in VivArcDi (Cmd+Opt+[ and ], Cmd+Opt+N, Cmd+Shift+K, Cmd+T); that it is free in Vivaldi is **to confirm**: Vivaldi's shortcut table cannot be read from its resources or `vivaldi.prefs`, so the manual checklist asks Tore to search it in Vivaldi Settings > Keyboard. `ModuleSettings.check` runs after the overrides, so a
stored switch is checked like a written one. `VivArcDi.start` calls `SettingsOverrides` between
reading `config.json` and `createEnabled` (`VivArcDi.ts` line 204 to 205); in a private window it
skips the overrides.

### The workspace label (`src/modules/workspacelabel/`, `src/styles/workspace-label.scss`, new)

Vivaldi 8.3 ignores `vivaldi.workspaces.button.show_name` for a button inside a tab bar toolbar while the
tab bar is left or right (Summary, Q-9), so the option is enforced by VivArcDi's own CSS, in the window,
independent of the page and of the waves.

| File | Role |
|---|---|
| `WorkspaceLabel.ts` | `Module`, `id = 'workspace-label'`, `privateWindows = 'allowed'` (it reads one preference and stores nothing). `start({ document, prefs, logger })`: when `prefs.available`, reads `WORKSPACE_NAME_PREF` (`vivaldi.workspaces.button.show_name`, the same constant as `WINDOW_PREF_KEYS`), sets or removes the marker on `document.body`, and follows `prefs.onChange(key, ...)` when `prefs.canFollow`; each change reads the value again and goes through one `FrameTask`. Without `prefs` it does nothing and logs one `warn`. `stop` removes the listener and the marker |
| `src/styles/workspace-label.scss` | One rule: `body[data-vivarcdi-workspace-name="hidden"] #{$workspace-button-label} { display: none }`, with `$workspace-button-label` built from `button[data-name="WorkspaceButton"]` and the existing token `$workspace-label` (`.button-title`) in `_tokens.scss`. No other selector, no `!important` unless Vivaldi's own inline style needs it (T17 checks on the lab) |
| `src/modules/index.ts`, `src/config.json` | Registers and enables `workspace-label`; adds `styles/workspace-label.css` to the `styles` list |
| `src/selectors/8.1.json` | Already holds `workspaceButton`, `workspaceButtonName` (`... span.button-title`) and `workspaceButtonIcon` (added by the scenario commit); the module needs only `body`, which the document gives |

The marker is the attribute `data-vivarcdi-workspace-name="hidden"` on `body`, set while the preference
is exactly `false`; any other value (`true`, `undefined`) removes it, which gives Vivaldi's own default.
`body` is chosen because Vivaldi rewrites classes of inner elements, and because 074 already marks the
same element with `data-vivarcdi-wave`.

**Interplay with 076.** 076 hides the same label under `body[data-vivarcdi-wave="breaking-wave"]`,
whatever the option says, and neither reads nor writes the option (076 FR-10). The two rules are
independent: different markers, the same declaration `display: none` on the same element, so in the
Breaking wave with the option `true` the label is hidden by 076 (the option has no effect there), and with
the option `false` by both, with no conflict and no order to maintain. In the other waves, and with no
wave, only ours applies. Ours never touches the icon, the accessible name or the tooltip (FR-16), as
076 does not. If 076's stylesheet is later made to hide the label through the option, that spec changes,
not this one. With the tab bar top or bottom, Vivaldi removes the label's element itself at `false`, and
our rule matches nothing there.

### Diagnostic

`BootReport` (039) already builds the summary line. When the window is not private, `VivArcDi.start`
writes the same text, versioned, to `vivarcdi.diagnostic` with `save`; the Troubleshooting section reads
it and the **Copy** button writes it to the clipboard. It holds versions, module ids and selector
names, no URL or title. Private windows write nothing; the section then says there is no report yet.

### Look (`src/styles/settings-page.scss`, new)

Linked by `settings.html`, not listed in `config.json` `styles` (that list is injected into the
window). The page reads Vivaldi's color variables (`--colorFg`, `--colorBg`, `--colorBgIntense`,
`--colorHighlightBg`, `--colorBorder`) where Vivaldi's own pages define them, with the fallback
value of each in the declaration so a missing variable still gives a readable page (AC-7). Measures
come from Vivaldi's "Layout presets" and "Page appearance": heading uppercase, 11px, letter-spacing,
a 1px rule; card 140px wide, 8px radius, 2px border in the highlight color when chosen, a check mark at
its top right; checkbox explanation in `--colorFgFaded`. Partials from `_tokens.scss` are used where
they fit. Tore checks the result by eye in this prototype phase (task T6).

## Risks

- **The page may not get `vivaldi.prefs`** in a file of ours. Unproven until AC-21 on Tore's install;
  the page degrades to a message (FR-10), and the Themes section works read-only without prefs.
- **The lab cannot hold the file**: its copy has no `vivarcdi/` folder and adding a file breaks the
  code signature. The two `live:` scenarios of this spec exist and are named, but they pass only
  after a change to [046](../046-live-verification/spec.md) that serves `vivarcdi/*.html` through
  CDP `Fetch` interception. That change is a follow-up spec, not written here.
- **Vivaldi versions**: the page uses no Vivaldi class names (NFR-4); only CSS variables, with fallbacks.
- **074 is a dependency** of the Waves section and of AC-9, and `Wave.preview` is a requirement on it. 075 ships the shell and three sections
  first.
- **The shortcut** may clash with a Vivaldi shortcut; `WindowKeys` takes it before Vivaldi, so a clash would silently hide Vivaldi's command. Tore confirms it is free (T10) or the default changes.
- **The icon preference** is a native Vivaldi pref (`vivaldi.workspaces.button.show_name`, found in Vivaldi 8.3's `prefs_definitions.json`). Vivaldi applies it within 0.5 s when the tab bar is top or bottom, but ignores it for a button in a tab bar toolbar while the tab bar is left or right (spike of 2026-11-28), so our own CSS and marker enforce it (Q-9). The key may be renamed by a Vivaldi update: the switch then reads `undefined`, shows off and disabled with the reason, and the marker is removed. A later Vivaldi that hides the label itself on a vertical bar would simply match our rule too, with no harm.
- **The bridge**: `chrome.runtime.sendMessage` and `connect` between a tab of the extension origin and `window.html` work (spike, proxy pages); that the real `vivarcdi/settings/settings.html` has the same privileges is unproven and covered by AC-21 together with `vivaldi.prefs`. If it fails, the Waves section is absent and the page says so.
- **The page file in the lab**: macOS kills a lab copy that holds a new file (code signature), so AC-1, AC-9 and AC-21 stay manual on Tore's install until 046 serves the file; AC-28 to AC-31 do not need it.

## Tests

Every test name is the `auto:` text of the criterion, verbatim; every `live:` scenario carries the
name and `spec: '075'` of its criterion. Each is written and seen red before the code.

| AC | Check | File |
|---|---|---|
| AC-1 | live: `opens the VivArcDi Settings page` | `tests/live/scenarios/opens-the-vivarcdi-settings-page.live.ts` |
| AC-2 | auto: `lists the registered sections in order` | `tests/settings/SettingsApp.test.ts` |
| AC-3 | auto: `shows a section registered by a module` | `tests/settings/SettingsApp.test.ts` |
| AC-4 | auto: `keeps the other sections when one fails` | `tests/settings/SettingsApp.test.ts` |
| AC-5 | auto: `marks only the chosen card` | `tests/settings/widgets.test.ts` |
| AC-6 | auto: `draws a checkbox with its explanation` | `tests/settings/widgets.test.ts` (draws a `SwitchRow` after T20; the name is kept) |
| AC-7 | auto: `takes its colors from Vivaldi's variables` | `tests/styles/settings-page.test.ts` (extended in T20 and T21 to the new rules; the name is kept) |
| AC-8 | auto: `shows the four wave layouts as cards in order` | `tests/settings/WavesSection.test.ts` |
| AC-9 | live: `applies a wave layout from the settings page` | `tests/live/scenarios/applies-a-wave-layout-from-the-settings-page.live.ts` |
| AC-10 | auto: `marks the current theme among the five` | `tests/settings/ThemesSection.test.ts` |
| AC-11 | auto: `writes only the enabled option of a module` | `tests/settings/FeaturesSection.test.ts` |
| AC-12 | auto: `lists every module with a switch` | `tests/settings/FeaturesSection.test.ts` |
| AC-13 | auto: `copies the boot diagnostic` | `tests/settings/TroubleshootingSection.test.ts` |
| AC-14 | auto: `reads a saved choice back and falls back on a bad one` | `tests/settings/SettingsChoices.test.ts` |
| AC-15 | auto: `writes nothing in a private window` | `tests/settings/SettingsChoices.test.ts` |
| AC-16 | auto: `starts normally when the settings page is missing` | `tests/modules/settingspage/SettingsPage.test.ts` |
| AC-17 | auto: `shows the save notice and keeps the old choice` | `tests/settings/SettingsChoices.test.ts` |
| AC-18 | manual: look in light and dark | checklist T10 |
| AC-19 | auto: `builds and installs the settings page file` | `tests/release/BuildAssets.test.ts` and `tests/installer/test_payload.py` |
| AC-20 | auto: `draws the previews with the measured structure` | `tests/settings/WavesSection.test.ts` |
| AC-21 | manual: the page opens with `vivaldi.prefs` | checklist T10 |
| AC-22 | auto: `shows the workspace icon option from the current preference` | `tests/settings/WorkspaceIconOption.test.ts` |
| AC-23 | auto: `writes show_name from the workspace icon checkbox` | `tests/settings/WorkspaceIconOption.test.ts` |
| AC-24 | auto: `allows only listed window preferences` | `tests/modules/settingspage/WindowPrefsBridge.test.ts` |
| AC-25 | auto: `leaves the waves alone when the workspace icon changes` | `tests/settings/WorkspaceIconOption.test.ts` |
| AC-26 | auto: `writes no window preference in a private window` | `tests/modules/settingspage/WindowPrefsBridge.test.ts` |
| AC-27 | auto: `disables the workspace icon option when preferences cannot be set` | `tests/settings/WorkspaceIconOption.test.ts` |
| AC-28 | live: `the workspace button shows only its icon` | `tests/live/scenarios/the-workspace-button-shows-only-its-icon.live.ts` |
| AC-29 | auto: `marks the body while the workspace name is off` | `tests/modules/workspacelabel/WorkspaceLabel.test.ts` |
| AC-30 | auto: `follows show_name when it changes` | `tests/modules/workspacelabel/WorkspaceLabel.test.ts` |
| AC-31 | auto: `hides the workspace label only under its marker` | `tests/styles/workspace-label.test.ts` |
| AC-32 | auto: `draws an on/off choice as a switch` | `tests/settings/widgets.test.ts` |
| AC-33 | auto: `a disabled switch keeps its state and shows its reason` | `tests/settings/widgets.test.ts` |
| AC-34 | auto: `draws the rows of a group in one card with separators` | `tests/settings/widgets.test.ts` |
| AC-35 | auto: `colors the feature icon by the group of its module` | `tests/settings/FeaturesSection.test.ts` |
| AC-36 | auto: `lists the application icons as radio cards` | `tests/settings/IconSection.test.ts` |
| AC-37 | auto: `shows the command for the chosen application icon and applies nothing` | `tests/settings/IconSection.test.ts` |
| AC-38 | auto: `styles the switch and the group card from Vivaldi's variables` | `tests/styles/settings-page.test.ts` |

The scenario of AC-28 sets the preference with the window's `vivaldi.prefs`, the same call the bridge
makes (it needs no page file), reads the button through the selectors `workspaceButton`,
`workspaceButtonName` and `workspaceButtonIcon`, and keeps its name and shape. It runs on the lab
fixture, whose tab bar is on the left, where Vivaldi alone never hides the name; it first reads
`vivaldi.tabs.bar.position` and fails with a clear message if it is not `left` or `right`, so the check
cannot pass through Vivaldi's own behavior. It then asserts the name is shown with `true`, hidden with
`false` (within 3 s, through our rule) with the icon still shown, and shown again with `true`;
`finally` restores the original value. It does **not** set the tab bar position (the earlier plan of the
spike, `"top"`, is dropped). The bridge, the checkbox logic, the marker and the rule are covered by the
`auto:` tests above; the marker test uses a fake `BrowserPrefs` with `onChanged`, and the stylesheet
test reads the compiled CSS, as `tests/styles/` does for the other modules.

AC-17 is checked on `SettingsChoices.set` returning `failed` and on the section keeping the previous
card checked.

## Amendment of 2026-11-29

Confirmed by Tore, 2026-11-29. Intent changes; behavior, bridge, storage and every existing test name
stay. Written before the code (T20 to T22 of [tasks](tasks.md)); the widgets built by T5 and T13 are
changed by those tasks.

### Widgets (`src/settings/widgets/`)

| File | Role | Pattern |
|---|---|---|
| `SwitchRow.ts` | Replaces `CheckboxRow`. A row: label and explanation at the left, toggle at the right. Same contract as before (label, explanation, `checked`, `disabled`, `reason`, `onChange`) | Widget |
| `SettingsCard.ts` | One rounded card holding rows; draws a separator between two rows, none after the last | Widget |
| `FeatureIcon.ts` | A rounded square with a small SVG glyph and the color of a group | Widget |
| `CardGroup.ts` | Unchanged: the exclusive choice with preview (waves, themes) and, in the Icon section, radio cards | Widget |

```ts
export interface SwitchOptions {
  readonly label: string;
  readonly explanation: string;
  readonly checked: boolean;
  readonly disabled?: boolean;
  readonly reason?: string;
  readonly onChange: (checked: boolean) => void;
}

export class SwitchRow {
  static render(host: HTMLElement, options: SwitchOptions): HTMLElement;
}

export class SettingsCard {
  static render(host: HTMLElement, rows: readonly HTMLElement[]): HTMLElement;
}
```

`SwitchRow.render` builds `div.vivarcdi-row` with `div.vivarcdi-row-text` (a `span.label` and a
`small.explanation`, italic, faded) and `button.vivarcdi-switch[role="switch"][aria-checked]` with a
`span.knob`. An activation (click, Space, Enter) flips `aria-checked` and calls `onChange` once; when
`disabled` the button has `disabled`, the state is not flipped, and `small.explanation` shows `reason`
when given (AC-33). The row is a `label`-like target: a click on the text also toggles, unless disabled.
No `input[type=checkbox]` is created anywhere (AC-32). `WorkspaceIconOption` and `FeaturesSection` call
`SwitchRow.render` with the options they passed to `CheckboxRow`; their tests keep their names and
read `aria-checked` instead of `checked`.

`SettingsCard.render` creates `div.vivarcdi-card-group` and appends the rows; the separator is drawn
by CSS (`row + row` border-top, 1px hairline), so the widget adds no separator element, and the test
(AC-34) reads the class of each row and the CSS rule is covered by AC-38.

### Groups and feature icons

`src/settings/FeatureGroups.ts` is data: `MODULE_GROUPS: Record<string, GroupId>` and
`GROUP_STYLES: Record<GroupId, { name: string; color: string; glyph: string }>`. First table (Q-11):

| Group | Modules |
|---|---|
| sidebar | `sidebar-look`, `column-scroll`, `space-header`, `favorites-grid`, `pinned-tabs` |
| address bar | `address-actions`, `copy-url`, `little-arc` |
| tabs | `peek`, `reopen-pinned`, `toolbar-waves`, `workspace-label`, `activation-marker` |
| pages | `bookmark-folders`, `live-folders`, `folder-preview`, `today-archive` |
| system | `call-pip`, `incognito`, `workspace-sync`, `settings-page` |
| neutral | any module not in the table |

`FeatureIcon.render(host, group)` returns `span.vivarcdi-feature-icon[data-group="<id>"]` with an inline
SVG glyph (no network, NFR-2); the color is a CSS custom property of the group, set in the stylesheet
by `[data-group]`, not inline, so the dark theme can adjust it. The table is a test target: AC-35
checks that a known module gets its group, an unknown one `neutral`, and that two groups never share a
color.

### Icon section (`src/settings/sections/IconSection.ts`, `src/settings/AppIcons.ts`)

`AppIcons.ts` is data, one file for 079 to replace: `APP_ICONS: readonly { id, name, image }[]` (the
`image` a relative path under `dist/settings/icons/`, built by the existing asset copier, which keeps
`.png`/`.svg` too: a one-line change in `AssetCopier`, covered by T22's test of AC-36) and
`ICON_COMMAND(id): string` returning the placeholder `vivarcdi icon apply <id>` (Q-10).

`IconSection` implements `SettingsSection` (`id = 'icon'`, title "Icon"; registration order is `Tab bar`, `Themes`, `Features`, `Icon`,
`Troubleshooting`). It draws `CardGroup` with one card per icon (the image as the preview, the name
below, a check mark on the chosen card). The chosen card is only local state of the section (the
first icon at open): there is no stored choice (FR-21). Below the cards a `pre` shows `ICON_COMMAND(chosen)`
and a **Copy** button (the same clipboard call as Troubleshooting). It uses no `SettingsChoices`, no
`prefs`, no bridge; a test gives it services that fail on any such call (AC-37).

### Look (`src/styles/settings-page.scss`)

New rules, all over Vivaldi's variables with fallbacks: `.vivarcdi-card-group` (radius 12px, 1px border
`--colorBorder`, background `--colorBgIntense`), `.vivarcdi-row` (flex, padding 12px 16px, the toggle at
the right) and `.vivarcdi-row + .vivarcdi-row` (1px border-top), `.vivarcdi-switch` (36 by 20px, radius
10px, off in `--colorBorder`, on in `--colorHighlightBg`, a 16px knob that moves 16px), `small.explanation`
(italic, `--colorFgFaded`), `.vivarcdi-feature-icon` (28px, radius 8px, group colors from a small
palette of custom properties). The stylesheet never styles `input[type=checkbox]` (AC-38). The group
palette is the only place with literal colors besides the fallbacks (AC-7).

### Risks of the amendment

- A switch is a `button`; tests that found the old `input` must change with T20 (same names).
- The glyphs are small hand-written SVG strings; a wrong one is only a look, checked by Tore in T21.
- 079 may choose another command or icon list: one file (`AppIcons.ts`) and Q-10 absorb it.

### Corrections from T20

What T20 built differs from the sketch above in these points; the design now says what the code does.

- `SwitchRow.render` returns the switch `button`, not the row, and `SwitchRow.setChecked(toggle, checked)`
  sets `aria-checked` without reporting a change. A section keeps the returned button to put the switch
  back after a failed write.
- The T20 stylesheet already holds `.vivarcdi-card-group`, `.vivarcdi-row + .vivarcdi-row` and a bare
  `.vivarcdi-feature-icon`. T21 adds only what is missing (the group colors by `[data-group]`, the
  separators on rows inside a card); it does not write those three rules again.
- `WorkspaceIconOption` has a status paragraph (`data-vivarcdi-status`) and the switch has its own
  `reason` field in the explanation line, so a disabled option can say its reason twice. T21 merges them
  into one line (the `show` of the runner's view, below, becomes the only writer). T20b only gathers the
  writers into one call, so the merge is one change.

### Amendment: commands

Added 2026-11-29 (T20b, structure only, no acceptance criterion). Today five places each save a value,
put the widget back when the save fails and write a message in their own way: `FeaturesSection.#save`,
`WorkspaceIconOption.#write`, `WavesSection.#choose` and `#apply`, `ThemesSection.#choose` and
`TroubleshootingSection.#copy`. The same three steps (run, undo on failure, tell the user) are repeated
five times with small differences. The pattern is **Command with an Invoker**
([refactoring.guru](https://refactoring.guru/design-patterns/command)): each user action is an object
with `execute` and `undo`; one `CommandRunner` runs it and owns save, revert and message.

```text
widget onChange / onChoose ──▶ section wires ──▶ runner.run(command, view)
                                                    │  command.unavailableReason()  non-null: refused, no execute
                                                    │  command.execute()            Promise<CommandOutcome>
                                                    │  failed: command.undo(), view.restore()
                                                    └─ view.show(message)           once per run
command ──constructor──▶ receiver: SettingsChoices | WindowPrefsApi | WavesApi | BrowserPrefs | CopyStrategy
```

**Files** (`src/settings/commands/`, new, built into `dist/settings/commands/`):

| File | Role | Pattern |
|---|---|---|
| `CommandOutcome.ts` | The result union | Value type |
| `SettingsCommand.ts` | The command interface | Command |
| `CommandRunner.ts` | Runs a command, collects the outcome, undoes, reports | Invoker |
| `ToggleModuleCommand.ts` | Writes `modules[id]` through `SettingsChoices` | Concrete command |
| `WriteWindowPrefCommand.ts` | Writes one window preference through `WindowPrefsApi` | Concrete command |
| `ChooseWaveCommand.ts` | Chooses a wave through `WavesApi`, with the `confirmed` flag | Concrete command |
| `ApplyThemeCommand.ts` | Sets `vivaldi.themes.current`; falls back to showing the installer command | Concrete command |
| `CopyTextCommand.ts` | Puts a text on the clipboard; also used by the Icon section of T22 | Concrete command |

```ts
export type CommandOutcome =
  | { readonly kind: 'done'; readonly message?: string }
  | { readonly kind: 'failed'; readonly message: string }
  | { readonly kind: 'refused'; readonly message: string }
  | { readonly kind: 'private'; readonly message: string };

export interface SettingsCommand {
  readonly id: string;
  unavailableReason(): string | null;
  execute(): Promise<CommandOutcome>;
  undo(): Promise<void>;
}

export interface CommandView {
  show(message: string): void;
  restore(): void;
}

export class CommandRunner {
  constructor(logger: Logger);
  run(command: SettingsCommand, view: CommandView): Promise<CommandOutcome>;
}
```

**Rules of `run`**, in this order:

1. `unavailableReason()` is read first. A non-null reason gives `{ kind: 'refused', message: reason }`
   without calling `execute`; `view.restore()` and `view.show(reason)` follow. `private` is the outcome
   of a write that learns of the private window only when it runs (the bridge answers `private`); a
   reason known beforehand is `refused`.
2. `execute()` runs. A rejection is turned into `{ kind: 'failed', message }`, the message being the
   error's own when it is a non-empty `Error.message` and the command's fixed text otherwise, as
   `WorkspaceIconOption` does today (`SAVE_FAILED_TEXT`). `run` never rejects.
3. On `failed`, `undo()` is called (a rejection of `undo` is logged with `warn` and does not hide the
   outcome), then `view.restore()`. On `refused` and `private`, `view.restore()` only: nothing was
   written, so there is nothing to undo. On `done`, neither.
4. `view.show(message)` is called exactly once per run with the message of the outcome, or `''` to clear
   it (`done` without a message). The texts that exist today stay as they are (`SAVE_FAILED_TEXT`,
   `PRIVATE_REASON`, `UNAVAILABLE_REASON`, the theme fallback, `Copied`, `Copy failed`;
   `CONFIRM_TEXT` is not an outcome, it belongs to the section's confirmation step).
5. The outcome is returned, so a section that must act on success (the theme card mark) reads
   `outcome.kind === 'done'`.

**What each command does**, with the receiver passed to its constructor:

- `ToggleModuleCommand(choices, id, enabled)`: `choices.set({ modules: { [id]: enabled } })`;
  `failed` maps to `failed`, `saved` and `memory` to `done` (as `FeaturesSection.#save` does). The 041
  notice already tells the user, so its `failed` message is `''`. `undo` is empty: a save that failed
  changed nothing (`SettingsChoices` never changes what `read` gives back on failure). The section's
  view restores the switch with `SwitchRow.setChecked(toggle, !enabled)`.
- `WriteWindowPrefCommand(prefs, key, value)`: `prefs.set(key, value)`; the bridge's typed errors keep
  their message. `WorkspaceIconOption` passes `!checked` (on means `show_name` is `false`), and its view
  restores the switch and writes the status line.
- `ChooseWaveCommand(waves, id, confirmed)`: `waves.choose(id, { confirmed })`; a rejection is `failed`
  with the error's message or `String(error)`, as `#apply` does. The **confirmation step stays a decision
  of the section**: `WavesSection.#choose` asks `needsConfirmation(id)`, shows the text of the wave ([074](../074-toolbar-waves/design.md#still-water-says-what-it-loses)), draws the **Replace my buttons**
  button, and builds and runs the command only once the user has confirmed (`confirmed: true`) or when no
  confirmation is needed (`confirmed: false`). The command knows nothing of the step. Its view has
  nothing to restore (the marks follow `onChange`), and its `show` writes the status paragraph.
- `ApplyThemeCommand(prefs, priv, id)`: `unavailableReason()` returns `To select this theme, run:
  ${THEME_COMMAND} ${id}` when `priv` or `!prefs.canSet`; `execute` calls `prefs.set(CURRENT_THEME_KEY,
  id)`, and when it throws logs a `warn` and returns `failed` with the same installer text. The section
  marks the card only on `done`.
- `CopyTextCommand(copier, text)`: `copier.write(text)`; `done` with `Copied`, `failed` with
  `Copy failed` after one `warn`. `TroubleshootingSection` keeps its guard (no report, no command) and
  builds the command with the report; the Icon section of T22 builds it with `ICON_COMMAND(chosen)`.

**Widgets stay unaware of commands.** `SwitchRow` and `CardGroup` take only an `onChange` or `onChoose`
callback, and the section wires it to `runner.run(command, view)`. A widget that knew `SettingsCommand`
would depend on the runner, the services and the outcome texts, would be harder to test with a plain
callback (AC-5, AC-6, AC-32 to AC-34 already do) and could not be reused by a section that has no
command. The section is the one place that knows both the widget and the command.

**Why not the alternatives.**

- **A `CommandRegistry`:** nothing looks a command up by name. Each section builds the command it needs
  at the moment of the action, from the values it holds. A registry would be a second list to keep in
  step and an indirection with no reader (YAGNI, [refactoring.guru](https://refactoring.guru/)). `id` on
  the command is for the logs and the tests. The `SettingsRegistry` of sections is a different thing and
  stays.
- **Strategy:** it swaps one algorithm inside a stable context, chosen once. Here the point is the
  action as an object that can be refused, undone and reported; the five actions are not interchangeable
  ways to do one thing. `SettingsSection` stays the Strategy it is.
- **Memento:** it saves a whole state snapshot of an originator. The previous value here is one boolean
  or one id that the widget already holds, and most writes are atomic, so `undo` is empty or one call; a
  snapshot object would be more than needed.
- **Template Method:** it fixes a skeleton in a base class and varies steps in subclasses. The skeleton
  here (check, run, undo, restore, show) is in one runner, which composes any command; inheritance would
  tie the five actions to one base class for no gain.

**Tests** (`tests/settings/commands/*.test.ts`, task T20b). They add no acceptance criterion and carry
no `auto:` text of a spec; their names are behavior names, written and seen red first, and none needs a
DOM: the runner gets a fake command and a fake `CommandView`, each command a fake receiver.

| Test name | File |
|---|---|
| `runs a command only when it is available` | `CommandRunner.test.ts` |
| `puts the switch back when the command fails` | `CommandRunner.test.ts` |
| `shows the outcome message once` | `CommandRunner.test.ts` |
| `calls undo only after a failure` | `CommandRunner.test.ts` |
| `turns a rejected execute into a failed outcome` | `CommandRunner.test.ts` |
| one test per outcome of each command (`done`, `failed`, `refused` or `private`) | `ToggleModuleCommand.test.ts`, `WriteWindowPrefCommand.test.ts`, `ChooseWaveCommand.test.ts`, `ApplyThemeCommand.test.ts`, `CopyTextCommand.test.ts` |

Every existing 075 test keeps its name and passes; they act through the DOM, so a body changes only if
it reads an old private handler.

**Risks of the commands.** The runner is a new place where a mistake touches all five sections: the
existing section tests are the guard, and T20b runs alone for that reason. The message texts must not
change by a word (visible behavior), and the empty `failed` message of `ToggleModuleCommand` is on
purpose.

### Open question of the amendment

- [x] **Q-12. DOM marks: classes or `data-vivarcdi-*` attributes.** The design and T20 mark the page's
  elements with classes (`vivarcdi-row`, `vivarcdi-switch`, `vivarcdi-card-group`,
  `vivarcdi-feature-icon`, `knob`, `label`, `explanation`), while the code-style rule says "DOM marks:
  `data-vivarcdi-*` attributes, never classes". The rule is written for Vivaldi's window, where Vivaldi
  rewrites classes; the settings page is our own document, so a class would not be overwritten there.
  *Recommendation:* follow the rule (attributes) in T21, and rename the T20 marks and their SCSS
  selectors in the same task, so the code has one convention and AC-38 reads one kind of selector;
  until Tore answers, T20 and T20b keep the classes. *Open (Tore).*

*Answer (Tore, 2026-11-29):* attributes, `data-vivarcdi-*`. T21 replaces the classes of T20 and writes the new rules on attributes.

## Amendment Q-13: the shortcut in web pages

Status: approved by Tore, 2026-12-05. Covers FR-23 to FR-27, AC-40 to AC-47 and the sentence on the
scenarios of AC-1 and AC-9 ([spec](spec.md#amendment-q-13-the-shortcut-works-while-a-web-page-has-the-focus)).

### Approach

Today `SettingsPage.start` attaches only a `WindowKeys` to the document of `window.html`
(`SettingsPage.ts:36-37`), and a web page in a webview keeps its keys. The fix follows
`ArchiveKeys`: a page script, `src/page/settings-keys.ts`, is kept in the tab pages by
`PageScriptInjector` and forwards the shortcut with the token of the window. The interface path stays
as it is.

```text
focus in the interface: window.html keydown ── WindowKeys ───────────────┐
focus in a web page:    settings-keys.js ── runtime message or console ──┴▶ SettingsKeys ──▶ SettingsOpener.open
```

`scripts/build.mjs` needs no change: `PageScriptBuilder` bundles every `src/page/*.ts`, so the file
becomes `dist/page/settings-keys.js` with the global `VivArcDiSettingsKeys`. No new selector: the
injector uses `webviewContainer` and `tabWebview` of the catalog. No new option, style or stored
value. The module stays `privateWindows = 'allowed'`: the script and the token live in memory only,
and each window forwards to itself.

### Shared pieces

`ArchiveKeys` holds the wiring that the settings shortcut needs (load the bundle, build the
injector, listen to runtime messages and console lines, remove all on stop; `ArchiveKeys.ts:46-82`),
and `archive-keys.ts` holds the matching page side. Both move to `core/` and `page/lib/` and gain a
second user; modules still do not import each other.

```ts
// src/core/browser/ForwardedKeys.ts
export type ForwardedKeysContext = Pick<ModuleContext, 'document' | 'selectors' | 'runtime' | 'payload' | 'logger'>;

export interface ForwardedKeysScript {
  readonly path: string;          // 'page/settings-keys.js'
  readonly globalName: string;    // 'VivArcDiSettingsKeys'
  readonly argument: unknown;     // passed to install() as JSON
  readonly purpose: string;       // for the logs of ScriptRunner
  readonly onMessage: (value: unknown) => void;
}

export class ForwardedKeys {
  constructor(context: ForwardedKeysContext, script: ForwardedKeysScript);
  start(): Promise<void>;         // rejects when the script cannot be set up
  stop(): void;                   // unsubscribes and detaches; the injector uninstalls
}
```

```ts
// src/page/lib/ForwardKeys.ts
export function forwardKeys(messageFor: (event: KeyboardEvent) => InterfaceMessage | null, consolePrefix: string): PageHook;
```

- `ForwardedKeys.start` injects `` `${bundle}\n${globalName}.install(${JSON.stringify(argument)});` `` and
  uninstalls with `` `globalThis.${globalName}?.uninstall();` ``, as `ArchiveKeys` does today.
- If `stop` runs while the bundle is still loading, `start` attaches nothing. `ArchiveKeys` lacks
  this check today (`ArchiveKeys.ts:64-82`), the late install of 038 F-2 one level up; moving it
  closes the gap there too.
- `forwardKeys` returns the capture `PageListener` for `keydown`: when `defaultPrevented` is false
  and `messageFor` gives a message, it calls `preventDefault`, `stopImmediatePropagation` and
  `sendToInterface(message, consolePrefix)`. Every other key is left alone.
- `InterfaceMessage` in `PageChannel.ts` is exported and gains `SettingsKeyMessage`.
- `ArchiveKeys` and `archive-keys.ts` use both pieces, with no change of their texts or messages.
  `copy-url`, `pinned-tabs` and `peek` are not moved here (their scripts depend on the tab).

### Message and page script

```ts
// src/modules/settingspage/SettingsKeyMessage.ts
export const SETTINGS_KEY_MESSAGE_TYPE = 'vivarcdi-settings-key';
export const SETTINGS_KEY_CONSOLE_PREFIX = 'vivarcdi-settings-key:';

export interface SettingsKeyMessage extends Record<string, unknown> {
  type: typeof SETTINGS_KEY_MESSAGE_TYPE;
  token: string;
}

export function parseSettingsKeyMessage(value: unknown): SettingsKeyMessage | null; // parsePageMessage + hasEnvelope
```

```ts
// src/page/settings-keys.ts
export function install({ token, shortcut }: { token: string; shortcut: string }): void;
export function uninstall(): void;
```

- The script gets the configured text and parses it with the module's `ShortcutPattern`, bundled by
  esbuild as `ShortcutKeys` is in the other scripts. Interface and page therefore share one rule.
- `ShortcutPattern.matches` compares the physical `code` and the exact modifiers
  (`ShortcutPattern.ts:61-66`). This is what macOS needs: Option changes `event.key`, never
  `event.code`.
- A text that does not parse installs nothing and removes an earlier install. The module only passes
  a text that parses.
- An event with `isTrusted === false` is ignored, so a page cannot open the settings with a key
  event it makes itself: FR-23 speaks of the user's press.
- The kept install is `new PageInstall('vivarcdi.settings.keys')`; a second install replaces it.

The bridge listener ignores this message: it has no `vivarcdi` field (`BridgeListener.ts`,
`asBridgeRequest`).

### The window side

```ts
// src/modules/settingspage/SettingsKeys.ts
export const DUPLICATE_MS = 500;
export const SCRIPT_MISSING_WARNING = 'the settings page shortcut works only while the interface has the focus';

export interface SettingsKeysSetup {
  readonly pattern: ShortcutPattern;
  readonly shortcut: string;            // the text of the same pattern, for the page
  readonly open: () => void;
  readonly now?: () => number;          // Date.now
}

export class SettingsKeys {
  constructor(context: ForwardedKeysContext, setup: SettingsKeysSetup);
  start(): Promise<void>;               // never rejects
  stop(): void;
}
```

- `start` attaches the `WindowKeys` first and without waiting, then a `ForwardedKeys` with
  `path: 'page/settings-keys.js'`, `argument: { token, shortcut }` and
  `purpose: 'settings page shortcut'`. The token is `crypto.randomUUID()`, one per instance.
- A received value opens the page only when `parseSettingsKeyMessage(value)?.token` equals the token.
- **Once.** Page and interface do not normally see the same press, and the script sends through the
  runtime or the console, never both (`PageChannel.ts`). As a guard, a request from one source
  (`interface` or `page`) that follows an opening asked by the **other** source within
  `DUPLICATE_MS` is dropped. Two presses from the same source behave as today.
- A pattern with neither `Mod` nor `Alt` starts no `ForwardedKeys`: only the `WindowKeys` is attached
  (FR-27).
- If `ForwardedKeys.start` rejects, one `warn` with `SCRIPT_MISSING_WARNING` and the error; the
  `WindowKeys` stays (FR-25). A refused `executeScript` is already warned once by `ScriptRunner`.
- `SettingsPage` replaces its `#keys: WindowKeys` with a `SettingsKeys`, built in `start` and stopped
  in `stop`. `start` stays synchronous (`void keys.start()`), so button and bridge do not wait.
- The fallback of an invalid option stays one warning, and gives both `pattern` and `shortcut` the
  default `DEFAULT_SHORTCUT`.

The existing tests of `SettingsPage.test.ts` keep their names. Their fake context gains a `payload`
loader and the two webview selectors, so that they still see the warnings they assert.

### Scenarios and harness

- `pressSettingsShortcut` (`tests/live/scenarios/settingsPage.ts:63-67`) blurs the address field
  today, which leaves the focus where it was. It focuses the address field instead, so the press
  reaches the interface. This covers the scenarios of AC-1 and AC-9, and the others that use the
  helper (the website appearance ones of 089).
- `Driver.pressInTab(urlSuffix, key, modifiers)` sends the key to the debugging target of a tab, with
  the same key definitions as `press`; both live in `scripts/live/KeyPress.ts`, which keeps `Driver.ts`
  within its line limit. `press` sends to `window.html`
  only.
- The scenario of AC-45 serves one page from `127.0.0.1` (as the 058 pinned group scenario does),
  opens it active, focuses its webview, checks that `document.activeElement` in `window.html` is that
  webview (else it fails with a clear message), presses the shortcut in the tab and waits with
  `waitForSettingsTab`. It asserts exactly one settings tab, then closes both tabs and the server.

### Limits and risks

- Pages that refuse page scripts, the Start Page among them, keep today's behavior (spec, Limits).
- `executeScript` reaches the top frame only: with the focus inside an embedded frame the shortcut is
  not forwarded. Web panels and other webviews outside `tabWebview` are not reached either. Same
  reach as the other page shortcuts.
- The script runs from `loadcommit`: a capture listener that the page put on `window` earlier still
  sees the key.
- A `shortcut` with neither `Mod` nor `Alt` is not forwarded (FR-27).
- Not proven until the lab run: that focusing the address field does not leave the edit popup of 082
  in the way of the press, and that a key sent to the tab target reaches the injected script.

### Version

A defect fix: branch `fix/settings-shortcut-in-pages`, **patch** bump over the version on `main`
(`0.81.2` at the base of this design, so `0.81.3`).

### Tests

| Requirement | AC |
|---|---|
| FR-23 | AC-40, AC-42, AC-45, AC-46 |
| FR-24 | AC-41 |
| FR-25 | AC-43 |
| FR-26 | AC-44 |
| FR-27 | AC-47 |

| AC | Check | File |
|---|---|---|
| AC-40 | auto: `opens the settings page on a shortcut forwarded by a page` | `tests/modules/settingspage/SettingsKeys.test.ts` |
| AC-41 | auto: `ignores a settings shortcut with a foreign token` | `tests/modules/settingspage/SettingsKeys.test.ts` |
| AC-42 | auto: `forwards only the configured settings shortcut` | `tests/page/PageScripts.test.ts` |
| AC-43 | auto: `keeps the settings shortcut when page scripts are missing` | `tests/modules/settingspage/SettingsKeys.test.ts` |
| AC-44 | auto: `removes the settings page script on stop` | `tests/modules/settingspage/SettingsKeys.test.ts` |
| AC-45 | live: `opens the settings page from a focused web page` | `tests/live/scenarios/opens-the-settings-page-from-a-focused-web-page.live.ts` |
| AC-46 | manual | checklist T29 |
| AC-47 | auto: `does not forward a shortcut without Mod or Alt` | `tests/modules/settingspage/SettingsKeys.test.ts` |

Tests with no criterion, named after the behavior:

| Test name | File |
|---|---|
| `presses the settings shortcut with the focus on the interface` | `tests/live/SettingsShortcut.test.ts` |
| `pressInTab sends the key to the tab and not to the window` | `tests/live/Driver.test.ts` |
| `forwarded keys inject nothing after stop` | `tests/core/browser/ForwardedKeys.test.ts` |
| `opens once when the interface and a page report the same press` | `tests/modules/settingspage/SettingsKeys.test.ts` |

- AC-42 uses the default and a second combination, presses with the `key` macOS gives under Option
  (`code: 'Comma'`), and checks that a wrong modifier, another code, a handled event and an untrusted
  one are neither cancelled nor sent.
- `PageScripts.test.ts` lists every file of `src/page/`: `settings-keys` joins `CASES` and
  `vivarcdi.settings.keys` joins `KEYS`.
- The sentence on AC-1 and AC-9 is covered by `presses the settings shortcut with the focus on the
  interface` and by the two scenarios themselves, whose names do not change.
