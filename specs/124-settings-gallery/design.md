# 124 Settings gallery: design

| | |
|---|---|
| Status | Implemented |
| Spec | [spec.md](spec.md) |
| Approved | Tore, 2026-12-30 (in chat: "approvo design e task della 124") |

It says **how**; the spec says **what**. File references are those of `089b4700` (0.122.1).

## Approach

The page keeps its services, its sections and the bridge of [075](../075-settings-page/design.md).
Three things change:

1. **Colors.** The window answers a new read-only channel with the four values it wears. The page
   derives every other color from them and writes them as custom properties on its root element.
2. **Tabs.** `SettingsApp` draws one panel per tab instead of one list. Every section stays in the
   document with its id; the closed tabs are `hidden`.
3. **Drawings.** One class draws a small window. The theme, tab bar and website cards use it.

Rejected:

- **Look up the chosen theme in `Palettes`.** Answered in Q-1: wrong for a workspace with a color of
  its own and for the themes of Vivaldi.
- **Send the finished colors of the page from the window.** The window would carry the style of a page
  that is almost always closed. It sends what it wears; the page decides what to do with it.
- **Trust the dark flag of the Vivaldi theme.** With Vivaldi's Dark theme and the VivArcDi look, the
  theme is dark and the sidebar is light (measured below). The page looks at the ink instead.
- **Draw a tab only when it opens.** The search needs every option, and the live scenarios of today read
  sections by id.
- **A separate list of results.** It would need a second copy of every switch, kept in step with the
  first. The search hides what does not match and leaves the rest in place.

## Measured facts

A throwaway probe on the lab, run
[52753501252](https://github.com/valsar6/VivArcDi/actions/runs/52753501252), Vivaldi 8.3.4191.69 on
Linux, payload 0.122.1, one window.

| Fact | Consequence |
|---|---|
| A request and its reply take about 2.4 ms | 300 ms is a wide limit; the wait is not seen |
| `sender.tab.windowId` of messages and of the port is the id of the page's window | The window can tell whether the page is its own |
| The port reports `onDisconnect` when the tab closes | The window knows when to stop watching |
| After a change of theme, `#browser` changes twice: `class,style` at 4 to 8 ms, still with the old space color, then the palette at 12 to 15 ms | The window reads again on the next frame after each change, and sends only what differs |
| Without a gradient, `--vivarcdi-gradient` is empty | The page paints the space color |
| With Vivaldi's Dark theme and the VivArcDi look, `.theme-dark` is set but the space is `#d0c9c5` with ink `#212121` | Light or dark comes from the ink |
| With the Vivaldi skin, the space, the pill and the ink resolve to the colors of the Vivaldi theme, and `#browser` itself has another background behind the column | The page reads the space, the color the column paints, not the background of `#browser` |
| The grain is `none` in every palette read | The channel does not carry it |
| The page can be measured at 480, 900 and 1400 px by the width of its `webview` | AC-16 needs no change of the window size |

What was not measured: two windows open at once. The scenario of AC-8 opens a second window and checks
that the page follows its own (T8).

## Components

Window side, in `src/modules/settingspage/`:

| Class or file | Responsibility | Pattern |
|---|---|---|
| `bridge/WindowColorsProtocol.ts` | Channel `window-colors`, call `read`, message `window-colors-changed`, type `WindowColors { space, ink, gradient, highlight }` and its check | Like `FocusProtocol` |
| `WindowColorsBridge.ts` | Reads the computed values of `#browser`; answers `read`; watches while a page of this window is open; pushes a change | Channel handler, `MutationObserver` + `FrameTask` |
| `BridgeListener.ts` | Two additions: a channel may be bound to the window's own pages, and a listener learns how many of those have a port open | Router |
| `SettingsPage.ts` | Builds and stops the new bridge with the others | Composition |

Page side, in `src/settings/`:

| Class or file | Responsibility | Pattern |
|---|---|---|
| `WindowColorsClient.ts` | `read()` and `onChange()` over `BridgeCaller` | Proxy, like `WavesClient` |
| `look/PageColors.ts` | From `WindowColors` to the colors of the page | Pure function |
| `look/PageLook.ts` | Asks, waits 300 ms at most, writes the properties on the root, follows the changes | Injected timers and `matchMedia` |
| `look/CssColor.ts` | Any `#rgb`, `#rrggbb` or `rgb()` text to `#rrggbb`, or null | Pure function |
| `SettingsTabs.ts` | The tab list: open tab, keyboard, address | ARIA tabs |
| `SettingsSearch.ts` | Filters the options | Attribute filter |
| `SettingsApp.ts` | Draws header, tabs, panels and sections | As today |
| `widgets/WindowDrawing.ts` | Draws the small window | One drawing, three uses |
| `widgets/CardGroup.ts`, `widgets/FeatureIcon.ts` | The check mark becomes an SVG next to the name; the icon loses its group color | As today |

`CssColor` accepts what the private parser of `sidebarlook/VivaldiInk.ts` accepts. That one stays where
it is, because modules do not import the page. `ColorMath` (`spacetheme`), `VivaldiInk` and `Palettes`
are imported from where they are, as the page already does with `SkinChoice`.

## The color channel

**Which window answers.** A request from the page reaches `window.html` of every open window, and the
first reply wins. So this channel is bound: `BridgeListener` compares `sender.tab.windowId` with
`BrowserRuntime.currentWindowId()`, and a window that is not the page's returns `false`, that is, does
not answer. Pushes go only to the ports of its own pages. The channels of 075 stay as they are,
because their answers are the same in every window.

`currentWindowId()` is asynchronous. The channel is registered when the id is known; a page that asked
before gets the push that follows the registration.

**What it reads.** `getComputedStyle(#browser)`: `--vivarcdi-space`, `--vivarcdi-ink`,
`--vivarcdi-gradient`, `--colorHighlightBg`. With the look off the first two are empty, and
`--colorBg` and `--colorFg` take their place.

**When it watches.** With the first port of its own page the bridge observes `style`, `class`,
`data-vivarcdi-palette` and `data-vivarcdi-gradient` of `#browser`. With the last port closed it
disconnects the observer and cancels the frame. No page, no observer and no read (NFR-5).

**What it refuses.** Every call but `read` gets `unknown-call`, the reply of 075. The channel has no
argument.

## The colors of the page

`PageColors` starts from the space and the ink. The page is dark when white has less contrast with the
ink than black has.

| Color | Rule | Lowest contrast measured |
|---|---|---|
| Ground | The gradient, or the space without one | |
| Ground ink | The ink of the window; used by the name and the tabs | 6.9 on the ground |
| Panel | Light: the space mixed with 92% white. Dark: hue and saturation of the space, lightness 0.12 | |
| Ink | The ink of the window, or black or white when `VivaldiInk.inkFor` says its secondary text would not reach 4.5 | 10.4 on the panel |
| Secondary text | 75% ink, 25% panel | 5.4 on the panel |
| Line | 14% ink. It also borders the panel, which on a white space has the color of the ground | decoration |
| Tint | 8% ink, behind the feature icons and under the pointer | ink 9.0 on the tint |
| Switch off | 60% ink; the knob has the color of the panel | 3.5 on the panel |
| Highlight | `--colorHighlightBg`, made darker (light page) or lighter (dark page) in steps of 0.04 until it reaches 3 on the panel | 3.1 on the panel |

The numbers are the rules applied to the values of the probe: the five VivArcDi themes and the eleven
themes of Vivaldi, with the VivArcDi look and with the Vivaldi skin, 32 sets in all. The highlight
moves in six of them, by five steps at most. It draws rings, switches and focus, never text: at 3:1 it
is too light for words. Links are in ink, underlined.

The search field lies on the ground but has the panel as its background, so its text follows the same
rules. The root also gets `color-scheme`, so that the scroll bars and the field agree.

**Neutral sets.** Two `WindowColors` go through the same rules: light `#ececee` with ink `#212121` and
highlight `#2f5fd0`; dark `#1c1c1e` with ink `#f2f2f2` and highlight `#9db8ff`.

**Order of events.**

1. The page starts with the body hidden by the stylesheet, on the plain light or dark canvas of the
   system. The sections are built meanwhile.
2. The colors arrive: `PageLook` writes the properties and marks the root with `data-vivarcdi-colors`,
   which shows the body.
3. Or 300 ms pass, or a value cannot be read: the neutral set of `prefers-color-scheme`. A refused
   request does not cut the wait: a window that is still starting refuses, then pushes its colors.
4. A later push replaces either, without a reload.

With `chrome.storage` or `vivaldi.prefs` missing, `PageStarter` applies the neutral set at once and shows
the message of today.

The stylesheet has no color of its own except the drawings of the five themes. This replaces the
fallbacks of 075/AC-7.

## Tabs

`SettingsSection` gets an optional `tab`: `look`, `features`, `import` or `help`. Without it the section
goes to Features, after the features (FR-2). The order in a tab is the order of registration, so
`PageStarter` registers Tab bar after Theme; that section is the only one that waits for the window, and
its place is kept until it arrives.

| Tab | Sections, with their titles |
|---|---|
| Look | `themes` Theme, `tab-bar-waves` or `tab-bar` Tab bar, `website-appearance` Websites, `icon` App icon |
| Features | `features` |
| Import from Arc | `import-from-arc` |
| Help | `troubleshooting` |

`#settings-nav` becomes the `tablist` and `#settings-main` holds four `tabpanel`s, so the ids that the
tests and scenarios read stay. A tab with one section does not repeat its title: the `h2` is there for
screen readers only.

Keyboard: one stop in the tab list; Left and Right move and open, around the ends; Home and End go to the
first and the last. The address is read at start and on `hashchange`. Opening a tab replaces the hash
with the id of its first section, without a new entry in the history.

## Search

An option is a row (`data-vivarcdi-row`) or a card (`data-vivarcdi-card`). Its text is its name and its
explanation. The match ignores case and accents and needs every word typed.

While the field has text, all the panels are shown, and `data-vivarcdi-filtered` hides the options,
groups and sections without a match. It is an attribute of its own, because sections already use
`hidden`. A match on the title of a section shows the whole section: this is how Import from Arc and Help
are found. A section that draws itself again while the field has text is filtered again.

The number of matches is said in a `role="status"` line. With none, the page shows `No setting matches
"…"` and the button **Clear search**. Escape clears the field too and returns to the open tab.

## The drawing of a window

`WindowDrawing` builds `div`s, no picture: a tab bar of 34% of the width with four favorites, four tabs
and the rows of buttons, and a page. It takes `{ colors, rows, page }`:

| Card | Colors | Rows | Page |
|---|---|---|---|
| Theme | Its own palette from `Palettes`, with the gradient | Those of the current layout, else one row above | Light or dark, as the theme |
| Tab bar | Those of the page's own properties | `preview.before` above the tabs, `preview.after` below | Light or dark, as the page |
| Website | Those of the page's own properties | As the theme card | Light, dark, or both halves for Auto |

The drawings are `aria-hidden`; the name of the card says it all. `PreviewDrawing` stays for the menu of
the layouts in the panel bar, which 124 does not touch.

The chosen card has a 2.5 px ring at 2 px from the drawing and a check mark before its name. App icons
keep their picture.

## Layout

From the chosen sketch: header of one line, panel with a radius of 12 px, titles of 22 px, card names of
13 px. Look has the five themes in one row, then Tab bar (four cards) and Websites (three) side by side,
then App icon. The breaks follow the width of the panel with container queries:

| Width | Themes | Tab bar and Websites | Header |
|---|---|---|---|
| 1100 px and more | 5 in a row | side by side | one line |
| 700 to 1099 px | 3 in a row | one above the other | name and search, then tabs |
| under 700 px | 2 in a row | one above the other, 2 in a row | the same; the tabs scroll sideways inside their own strip |

Motion: the wave under the open tab slides for 180 ms, and switches and rings change in 120 ms. All
transitions are inside `@media (prefers-reduced-motion: no-preference)`. Colors that arrive from the
window are not animated.

## Feature names

`FeatureTexts` gets the name next to the explanation, and `FeatureCatalog` uses it. Without an entry it
keeps `words(id)`. The square of `FeatureIcon` is the tint, and its glyph is in ink; `data-vivarcdi-group`
stays on it.

## Vivaldi interface

No new selector: `#browser` is `browser` in the catalog. No new private API. `chrome.runtime` messages and
ports are those of 075. If the sender carries no `tab`, the window does not answer and the page takes the
neutral set.

## Pressed Vivaldi elements

None.

## Configuration

No option.

## Tests that change

The checks of 075 that this spec replaces are removed with a note in its table: `lists the registered
sections in order`, `keeps the navigation in view and scrolls only the content`, `takes its colors from
Vivaldi's variables`, `styles the switch and the group card from Vivaldi's variables`, `colors the feature
icon by the group of its module`. Those that keep their name and need new expectations:
`draws the previews with the measured structure`, `marks only the chosen card`.

Live scenarios that click outside Look open the tab first, by the address of the section: the Arc import
ones and those on features.

## Risks

| Risk | Mitigation |
|---|---|
| The page is moved to another window and keeps the colors of the first | Accepted: a reload fixes it. If the first window closes, its port closes and nothing breaks |
| Vivaldi changes a variable name | An unreadable value gives the neutral set, and AC-7 fails in the lab |
| The body stays hidden | `PageLook` starts before the sections and its timer does not depend on the window; AC-10 covers it. If the script itself does not load, the page is empty, where today it shows its title alone |
| A workspace with a gradient of its own makes the header hard to read | `SpacePalette` already chooses the ink on the worst point of the gradient |
| Another branch changes `settings-page.scss` | 123 leaves this file alone. The implementation starts from the newest `origin/main` |

## Amendment of 2027-01-02: the tide and the animated features

| | |
|---|---|
| Status | Approved |
| Spec | [amendment](spec.md#amendment-of-2027-01-02-the-tide-and-the-animated-features) |
| Approved | Tore, 2027-01-02 (in chat: "approvo! inizia a scrivere") |

File references are those of `0b9ddf0b`. The drawings, the measures and the timings come from the prototype
that Tore approved.

### Approach

The sections, the services, the search and the color channel stay. Four things change:

1. The header gets a decoration layer, and the top edge of the panel becomes a wave.
2. `FeaturesSection` draws cards, each with a scene, in place of rows with a glyph.
3. A scene is data: an SVG and a list of steps. One player runs the steps of every scene.
4. `activation-marker` leaves the list and ignores the saved choices.

Rejected:

- **GIF or video files.** They have fixed colors, so they would need one set per theme and would still be
  wrong with the Vivaldi skin. They also blur on sharp screens and cannot stop on the still drawing.
- **CSS keyframes.** A scene has up to 19 steps with their own delays. As rules they would be hundreds of
  lines far from the drawing, and a second quick click could not restart them cleanly.
- **Hide the marker's row with the stylesheet.** The saved choice would still switch it off.

### The header and the tide

`settings.html` gets a first child in the header, `#settings-horizon`, `aria-hidden` and without pointer
events: the beam, the far wave, the lighthouse and the near wave. The small lighthouse that `main.ts` puts
in the heading goes away. The near wave has the color of the panel and a mask with the wave of the
prototype, 262 px long and 45 px high, written in the stylesheet as a `data:` address.

| Width of the page | Header | Lighthouse |
|---|---|---|
| 1100 px and more | 186 px, one line | 187 px high, 44 px from the left, beam to the right |
| 700 to 1099 px | 170 px, name and search, then tabs | 110 px high, 36 px from the right, beam to the left |
| under 700 px | the same, tabs in their own strip | 96 px high, 22 px from the right |

The header stays in view while the panel scrolls, as today. In a window less than 640 px high it is 64 px
shorter and the lighthouse shrinks with it, so that the options keep the room. `#settings-main` loses its
margins and radius and takes the whole width; its content keeps a maximum of 1304 px.

The beam is a light layer over the ground, and the name, the tabs and the wave of the open tab can be on
it. `PageColors` adds `--page-beam`: white at 42% on a light ground and at 9% on a dark one. When that
leaves the ink of the header under 4.5:1, it takes the strongest white that does not. The unit test on the
32 sets of colors covers it.

### The cards

`FeaturesSection` makes one grid per group, under the title of today. Each card is still the row of
`SwitchRow`, with `FeatureScene` in the place of the icon, so the search, the switch, the disabled state in
a private window and the click on the whole card stay as they are. The grid is
`repeat(auto-fill, minmax(min(100%, 280px), 1fr))`.

`FeatureScene` draws the frame with the SVG of the module, or the glyph of its group when there is none. The
frame is `aria-hidden`. An off scene gets `grayscale(1)` and an opacity of 45%, from the `aria-checked` of
the switch in the same card.

Some scenes contain words, such as "Work" and "Copied". `SettingsSearch` skips what is `aria-hidden`, or a
search for "work" would find them.

### The scenes

`src/settings/scenes/` has one file per group with its scenes, and `Scenes.ts` that joins them by module id:

```ts
export interface SceneStep {
  readonly part: string;
  readonly from: Keyframe | readonly Keyframe[];
  readonly delay: number;
  readonly duration: number;
  readonly easing?: string;
}

export interface Scene {
  readonly drawing: string;
  readonly steps: readonly SceneStep[];
}
```

The SVG is the final drawing. A step says where a part comes from, so a stopped or missing animation always
leaves the right picture. Parts are found by `data-part`. The colors are classes that the stylesheet fills
with the properties of the page; the fixed ones, such as those of the site icons, are in the same partial
and apply only under `[data-vivarcdi-scene]`.

`ScenePlayer` runs a scene with `Element.animate`:

| Call | What it does |
|---|---|
| `play(card)` | Cancels what runs in the card and starts the steps. Does nothing with reduced motion or without `animate` |
| `stop(card)` | Cancels what runs, which leaves the still drawing |
| `follow(card)` | Plays after the mouse has rested on the frame for 150 ms, unless the scene already runs |

`main.ts` gives it `calm`, which reads `prefers-reduced-motion` at each call, as it does today for
`prefersDark`. `FeaturesSection` calls `play` when a switch goes on, and `stop` when it goes off and in the
`restore` of a failed save.

### The window marker

`FeatureCatalog` leaves out `MARKING_MODULE` of `src/core/boot/BootReport.ts`, and `SettingsOverrides` skips
it among the saved switches. The stored choice stays where it is and nobody reads it: no migration. Its
name and its place among the groups are removed.

### Stylesheet

`settings-page.scss` has 907 lines, so the new rules go in two partials: `_settings-tide.scss` and
`_feature-scenes.scss`. The gray of an off scene fades in 200 ms, inside the one block for motion. The
steps of the scenes are not in the stylesheet: AC-26 and AC-27 check them on the player and on the data.

### Tests that change

- `keeps the features of a group in one card` keeps its name; the card becomes the grid of the group.
- `names the features by what they do` has the new names, and no marker.
- `takes its colors from the properties of the page` also leaves out `[data-vivarcdi-scene]`.
- `the settings page is readable on every theme` also adds the beam to what is behind the text of the
  header.
- `the settings page fits its width` already measures the rows, so it covers the cards.

The scenario `a feature scene plays in the settings page` uses Unread dot, which starts off: it switches it
on, reads `getAnimations()`, waits for the end, compares the size of the card before, during and after, then
puts the saved choice back.

### Risks

| Risk | Mitigation |
|---|---|
| Many scenes at once make the page slow | Only the card the user acts on moves. The lab scenario also reports the longest frame |
| The lab asks for reduced motion and no scene runs | The scenario reads the setting first and fails with that reason |
| A new module has no scene | AC-20 fails in the unit tests until one is drawn |
| A Vivaldi theme makes a scene hard to read | The scenes use the colors that `PageColors` already checks, and the name and the switch say it all |
