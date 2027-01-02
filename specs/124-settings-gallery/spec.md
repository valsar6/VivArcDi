# 124 Settings gallery

| | |
|---|---|
| Status | Implemented |
| Phase | 3 |
| Owner | Tore |
| Approved | Tore, 2026-12-30 (in chat: "approvo la 124"): Q-1 to Q-4 as proposed. Design and tasks approved on the same day |
| Amendment | 2027-01-02: the tide header, a gallery of animated scenes in Features, and the window marker out of the list (FR-10, FR-11 and NFR-4 replaced, FR-13 to FR-18, NFR-7, AC-20 to AC-31, Q-5 to Q-7): Approved by Tore, 2027-01-02 (in chat: "approvo, grazie!"); not yet implemented. [Amendment](#amendment-of-2027-01-02-the-tide-and-the-animated-features) |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

VivArcDi Settings ([075](../075-settings-page/spec.md)) is one long page of sections, always painted in
light colors, whose small previews say little about the result. This spec rebuilds it as a gallery:
four tabs, and in the first one every choice of look is drawn as a whole Vivaldi window. The page
wears the colors of the window it belongs to, in light and in dark.

Tore chose this layout on 2026-12-30 among three sketches. The page is first of all for giving
VivArcDi its shape. Today it is anonymous, does not show the effect of a choice and has the wrong
colors.

## User stories

- **US-1.** As a user, I want to see what my window will look like before I choose, so that I do not try every option in turn.
- **US-2.** As a user, I want the page to have the colors of my theme, so that it reads as a part of VivArcDi and does not glare in a dark window.
- **US-3.** As a user, I want the features named by what they do, so that I find the one I am looking for.

## Expected behavior

### Today

| Case | What happens |
|---|---|
| Layout | A list of links on the left and seven sections in one column. The Features section alone has 25 rows, and the tab bar layouts come last |
| Colors | The page is a document of its own and gets no theme variable. A lab probe (GitHub run 52741793939, Vivaldi 8.3.4191.69, payload 0.122.1) read `--colorFg`, `--colorBg`, `--colorBgIntense`, `--colorHighlightBg` and `--colorBorder` as empty there, so it paints its light fallbacks. That it stays light under a dark theme follows from this and was not measured. 075/AC-7 is not met |
| Previews | A theme is a two-color swatch and a tab bar layout is a few gray bars |
| Feature names | Made from the module id, such as "Column scroll" and "Activation marker" |

### After

```text
+--------------------------------------------------------------------+
| (lighthouse) VivArcDi    Look  Features  Import from Arc  Help  [find] |
|                          ~~~~                                      |
| +----------------------------------------------------------------+ |
| | Theme                          Colors from the Vivaldi theme o | |
| | [window]  [window]  [window]  [window]  [window]               | |
| | Light v   Pink      Green     Dark      Pure Dark              | |
| |                                                                | |
| | Tab bar        Workspace icon only o     Websites              | |
| | [win] [win] [win] [win]                  [win] [win] [win]     | |
| | Still Ripple Swell Breaking v            Light Dark  Auto v    | |
| |                                                                | |
| | App icon                                                       | |
| +----------------------------------------------------------------+ |
+--------------------------------------------------------------------+
```

**Four tabs.** The header has the lighthouse, the name, four tabs and a search field. A small wave
marks the open tab. The content lies on one rounded panel, over the color or gradient of the window.

| Tab | What it holds, with the section ids of today |
|---|---|
| Look | Theme (`themes`), Tab bar (`tab-bar-waves` or `tab-bar`), Websites (`website-appearance`), App icon (`icon`) |
| Features | Every module, in the groups of today (`features`) |
| Import from Arc | The import, as today (`import-from-arc`) |
| Help | The diagnostic, its Copy button and the link to report a problem (`troubleshooting`) |

**Every choice of look is a window.** One drawing of a Vivaldi window, with tab bar, favorites, tabs
and page, serves all the cards. A theme card has the colors of that theme. A tab bar card has the
buttons where that layout puts them. A website card has a light page, a dark page, or half and half
for Auto. The tab bar and website cards take the colors of the current window, so after a change of
theme they show the new one. App icons stay pictures of the icon.

**The colors come from the window.** The window tells the page the colors it wears now: those of the
VivArcDi theme, of a workspace with a color of its own, or of the Vivaldi theme when "Colors from the
Vivaldi theme" is on. When they change, the page changes too, without a reload. If the window does not
answer, the page uses a neutral light or dark set, as the system asks.

**Search.** Typing in the field shows the matching options of every tab in one list, by name and
explanation, each still usable in place. Clearing it goes back to the open tab.

**What stays.** Every option of today, what it does, where it is stored and when it applies. The
messages for a private window, for a failed save, for a missing API and for a replaced toolbar stay
too, as do the shortcut and the button that open the page.

### Feature names

The explanations stay as they are. Only the names change.

| Module | Name |
|---|---|
| `sidebar-look` | Arc look |
| `space-theme` | Colors for each workspace |
| `column-scroll` | Scroll the tab columns |
| `space-header` | Workspace name above the tabs |
| `favorites-grid` | Favorites as tiles |
| `pinned-tabs` | Arc pinned tabs |
| `single-column` | One column |
| `unread-dot` | Unread dot |
| `address-actions` | Copy and share in the address bar |
| `copy-url` | Copy address shortcut |
| `little-arc` | Little Arc |
| `drag-split` | Drag to split view |
| `peek` | Peek |
| `reopen-pinned` | Reopen pinned tabs |
| `toolbar-waves` | Tab bar layouts |
| `workspace-label` | Option to hide the workspace name |
| `activation-marker` | Window marker |
| `bookmark-folders` | Bookmark folders as tab folders |
| `live-folders` | Live Folders |
| `folder-preview` | Folder preview |
| `today-archive` | Archive of old tabs |
| `call-pip` | Calls in a small window |
| `incognito` | Private window look |
| `workspace-sync` | Workspaces in step across windows |
| `settings-page` | Settings button and shortcut |

## Requirements

### Functional

- **FR-1.** The page has the tabs Look, Features, Import from Arc and Help, in this order, and opens on Look. One tab is open at a time.
- **FR-2.** Every section that 075 and later specs register is in one tab. A section that names no tab is in Features, after the features.
- **FR-3.** An address with the id of a section (`#features`) opens its tab. The tabs work from the keyboard as tabs do: one stop, arrows, Home and End.
- **FR-4.** Each theme, tab bar layout and website appearance is a card with the drawing of a whole window. The tab bar drawings follow the wave data of 074.
- **FR-5.** The chosen card has a ring and a check mark next to its name.
- **FR-6.** The page paints its background, panel, text, lines and highlight with colors that the window sends over the bridge of 075.
- **FR-7.** When the colors of the window change, the page follows without a reload.
- **FR-8.** If the window sends no colors within 300 ms, the page shows a neutral set, light or dark as the system asks. It takes the window's colors if they come later. Before that it shows no other colors.
- **FR-9.** The search field filters the options by name and explanation, over all the tabs. With no match it says so and offers to clear the field.
- **FR-10.** The features have the names of the table above. A module that is not in the table keeps a name made from its id.
- **FR-11.** The icon of a feature is drawn in the text color on a tint of it, in place of the six fixed colors of 075/FR-19.
- **FR-12.** The page fits the width of its tab: the cards go on more rows and the tabs stay reachable, down to 480 px.

### Non-functional

- **NFR-1.** No stored value, preference or message of today changes. The new channel for the colors only reads.
- **NFR-2.** No font, picture or script from the network.
- **NFR-3.** Text has a contrast of at least 4.5:1, and icons, rings and switches of at least 3:1, on every VivArcDi theme and on the light and dark themes of the lab.
- **NFR-4.** Motion is at most 220 ms and only answers an action. With reduced motion there is none.
- **NFR-5.** A user who never opens the page pays nothing: the window reads its colors only when the page asks, and watches them only while the page is open.
- **NFR-6.** Works on macOS, Debian and Windows.

## Acceptance criteria

Written in [EARS](../README.md#acceptance-criteria). `auto` names a unit test, `live` a scenario of the
live lab.

| ID | Criterion | Check |
|---|---|---|
| AC-1 | WHEN the page opens, THE page SHALL show the four tabs in order, with Look open. | auto: `opens the settings on the look tab` |
| AC-2 | THE page SHALL put every registered section in exactly one tab, and one that names no tab in Features. | auto: `keeps every section in one tab` |
| AC-3 | WHEN the address names a section, THE page SHALL open the tab that holds it. | auto: `opens the tab of the section in the address` |
| AC-4 | WHEN the user presses an arrow, Home or End on a tab, THE page SHALL move to the tab that key names. | auto: `moves between the settings tabs with the keyboard` |
| AC-5 | THE Look tab SHALL draw a window with a tab bar and a page in each theme, tab bar and website card. | auto: `draws a window in every look card` |
| AC-6 | THE tab bar cards SHALL place the buttons above and below the tabs as the wave data says. | auto: `draws each tab bar layout from its wave` |
| AC-7 | WHEN the page opens, THE background and the text of the page SHALL have the colors of the window. | live: `the settings page wears the colors of the window` |
| AC-8 | WHEN the user chooses a dark theme on the page, THE page SHALL turn dark without a reload. | live: `the settings page follows a change of theme` |
| AC-9 | WHILE "Colors from the Vivaldi theme" is on, THE page SHALL have the colors of the Vivaldi theme. | live: `the settings page wears the vivaldi skin` |
| AC-10 | IF the window sends no colors within 300 ms, THEN THE page SHALL show the neutral set the system asks for. | auto: `uses the neutral colors when the window does not answer` |
| AC-11 | WHILE the page waits for the colors, THE page SHALL NOT show another set. | auto: `shows no other colors while it waits for the window` |
| AC-12 | WHEN the user types in the search field, THE page SHALL show the matching options of every tab and no other. | auto: `finds an option in any settings tab` |
| AC-13 | WHEN nothing matches, THE page SHALL say so and offer to clear the field. | auto: `says when no setting matches` |
| AC-14 | THE Features tab SHALL show the names of the table, and a name made from the id for any other module. | auto: `names the features by what they do` |
| AC-15 | THE text of the page SHALL have a contrast of at least 4.5:1, and its icons, rings and switches of at least 3:1, on the five VivArcDi themes and with the Vivaldi skin. | live: `the settings page is readable on every theme` |
| AC-16 | WHERE the page is 480, 900 or 1400 px wide, THE page SHALL have no sideways scroll and no overlapping cards. | live: `the settings page fits its width` |
| AC-17 | WHILE the page is closed, THE window SHALL NOT watch its colors for it. | auto: `watches the colors only while the settings page is open` |
| AC-18 | THE channel of the colors SHALL refuse every request except reading them. | auto: `the color channel only reads` |
| AC-19 | WHERE reduced motion is asked for, THE page SHALL use no transition. | auto: `the settings page keeps still with reduced motion` |

The checks of 075 and later specs on choices, storage, private windows and failures keep passing with
their names.

## What changes in 075

075 has a note that points here. This spec replaces:

- 075/FR-1 and AC-39: the navigation list on the left becomes the four tabs.
- 075/FR-2 and AC-18: the page no longer copies the look of Vivaldi's settings.
- 075/AC-2: the order of the sections is the one of the tabs.
- 075/AC-7 and AC-38: the colors come from the window over the bridge, not from variables that never reach the page.
- 075/FR-19 and AC-35: the icon keeps the shape of its group and loses its fixed color.

## Out of scope

- New options, new themes and new tab bar layouts.
- Drawing the effect of each feature: the Features tab stays a list of switches.
- Applying the application icon ([079](../079-app-icon/spec.md)).
- Translations.

## Relation to 123

[123](https://github.com/valsar6/VivArcDi/pull/730) leaves the colors of the Settings page alone, because
the page paints its fallbacks. Here those fallbacks go away. The two can be implemented in either
order.

## Open questions

- [x] **Q-1.** Where do the colors of the page come from?
  - **A.** The window sends the colors it wears. They are right for every theme, also those of Vivaldi and of a single workspace.
  - **B.** The page looks up the chosen theme in the list of VivArcDi palettes. Simpler, but wrong with any other Vivaldi theme.
  - *Recommendation:* A.
  - Answered (Tore, 2026-12-30): A, the window sends them.
- [x] **Q-2.** Does the search field come with this spec? It was in the sketch, and 075 has none.
  - *Recommendation:* yes. With tabs, an option may be out of sight, and the field makes up for it.
  - Answered (Tore, 2026-12-30): yes, the search field is part of this spec.
- [x] **Q-3.** Do the feature icons lose their six fixed colors?
  - *Recommendation:* yes. Blue, green, purple and orange squares do not fit five themes, and the groups already have titles.
  - Answered (Tore, 2026-12-30): yes, the icons take the text color.
- [x] **Q-4.** Are the feature names of the table right?
  - *Recommendation:* yes, as written.
  - Answered (Tore, 2026-12-30): yes, the names of the table.

## Amendment of 2027-01-02: the tide and the animated features

Approved by Tore, 2027-01-02 (in chat: "approvo, grazie!"), with the answers below. The Look tab shows its choices, but the page around them is a plain rounded panel
and the Features tab is a list of rows. Its 25 icons are five glyphs, one per group, so the icon does not
say which feature the switch changes. Tore asked for a bolder page on 2027-01-02, chose the panel "The
tide" among three sketches and the gallery among three versions of the Features tab, and asked for
small animations that show the feature being switched on.

### Measured

| What | Where |
|---|---|
| The icon of a feature is the glyph of its group: eight features of Sidebar have the same one | `src/settings/FeatureGroups.ts`, `FeatureIcon.ts` |
| "Window marker" is not a feature. The stylesheets of the others apply only under its mark, so switching it off takes their look away at the next start | `src/modules/ActivationMarker.ts`, `src/styles/_tokens.scss` |
| A switch saved on the page wins over `config.json` at every start, also for a module that the page no longer lists | `src/settings/SettingsOverrides.ts` |
| "Scrolls the tab columns with the pointer" is wrong: everything below the favorites scrolls as one list | [053](../053-single-scroll/spec.md) |
| "Reopens a pinned tab at its saved address" is wrong: a new tab that opens a site already pinned goes to the pinned tab | [007](../007-reopen-pinned-tabs/spec.md) |
| The 24 scenes of the prototype last 1.1 to 1.85 seconds and change only transform, opacity, clip path and stroke offset | prototype of 2027-01-02, Firefox |

### After

```text
+--------------------------------------------------------------------+
|   /\     VivArcDi     Look  Features  Import from Arc  Help  [find] |
|  |##|=========================== beam ============================  |
|  |  |                      ~~~~                                     |
| ~~~~~~~~~~~~~~~~~~~~~~~~~~~ tide ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ |
|  Sidebar                                                           |
|  [ scene      ]  [ scene      ]  [ scene      ]  [ scene      ]    |
|  Favorites  (o)  Unread dot (o)  Pinned     (o)  Workspace  (o)    |
|  Shows your...   Shows a dot...  Draws pin...    Shows the...      |
+--------------------------------------------------------------------+
```

**The tide.** The header is a stretch of the window's color, with a lighthouse and its beam. The panel
rises from below with a wave as its edge and fills the page to the sides and the bottom, in every tab. The
name, the tabs and the search field stay where they are. Below 1100 px the lighthouse is smaller and moves
to the right. Header and tide stand still.

**A scene for each feature.** In Features, each feature is a card: a drawing of what it does, then its
name, explanation and switch. The groups of today stay as titles. There are four cards in a row at 1440
px, and one at 480 px. The scene of a feature that is off is gray and faint.

**The scene moves.** It starts from the window without the feature and ends on the still drawing. It plays
once when the feature is switched on, and when the mouse rests on the drawing. Nothing moves when the page
opens, and nothing repeats by itself. The scenes are drawn by the page and not GIF files, so they have the
colors of the window and stay sharp.

**Window marker leaves the list.** It always runs, also for a user who had switched it off.

Two features change name and explanation:

| Module | Name today | Name after | Explanation after |
|---|---|---|---|
| `column-scroll` | Scroll the tab columns | One scroll for the sidebar | Scrolls everything below your favorites as one list. |
| `reopen-pinned` | Reopen pinned tabs | Go to the pinned tab | When a new tab opens a site you already pinned, goes to that tab instead. |

### Requirements

- **FR-10** (replaces the requirement): The features have the names of the first table, with the two
  changes above and without `activation-marker`. A module that is not in the tables keeps a name made from
  its id.
- **FR-11** (replaces the requirement): Each feature has a scene of its own, drawn with the colors of the
  page. A module without a scene shows the glyph of its group in the same frame.
- **FR-13.** The header has the lighthouse, its beam and the tide, in the colors of the window. They are
  decoration: assistive technology does not meet them, and they never cover the name, the tabs or the search
  field.
- **FR-14.** The panel fills the page below the tide, in the four tabs and in the results of a search.
- **FR-15.** The features of a group are cards in a grid, with the scene above the name, the explanation and
  the switch.
- **FR-16.** The scene plays once when its feature is switched on, with the mouse or the keyboard, and when
  the mouse rests on it for 150 ms. Switching the feature off, or a failed save, stops it on the still
  drawing.
- **FR-17.** The scene of a feature that is off is gray and faint. The switch alone carries the state for
  assistive technology.
- **FR-18.** `activation-marker` has no switch, and a choice saved for it in the past has no effect.
- **NFR-4** (replaces the requirement): Motion only answers an action. It is at most 220 ms, except for the
  scenes of the features, which last at most 2 seconds and never repeat by themselves. With reduced motion
  there is none, and the scenes stay still.
- **NFR-7.** A scene changes only transform, opacity, clip path and stroke offset, so it never moves the
  rest of the page.

### Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-20 | THE Features tab SHALL draw a different scene for each module of `config.json` except `activation-marker`. | auto: `draws a scene of its own for every feature` |
| AC-21 | WHERE a module has no scene, THE page SHALL show the glyph of its group in the frame. | auto: `shows the group glyph for a feature without a scene` |
| AC-22 | WHEN the user switches a feature on, THE page SHALL play its scene once. | auto: `plays the scene when a feature goes on` |
| AC-23 | WHEN the user switches a feature off, or the save fails, THE page SHALL stop its scene on the still drawing. | auto: `stops the scene when a feature goes off` |
| AC-24 | WHEN the mouse rests on a scene for 150 ms, THE page SHALL play it, and SHALL NOT when the mouse leaves earlier. | auto: `plays the scene under a resting mouse` |
| AC-25 | WHEN the Features tab opens, THE page SHALL play no scene. | auto: `keeps the scenes still when the tab opens` |
| AC-26 | WHERE reduced motion is asked for, THE page SHALL play no scene. | auto: `keeps the scenes still with reduced motion` |
| AC-27 | THE scenes SHALL end within 2 seconds, never repeat, and change only transform, opacity, clip path and stroke offset. | auto: `keeps the scenes short and light` |
| AC-28 | THE Features tab SHALL NOT list `activation-marker`. | auto: `leaves the window marker out of the features` |
| AC-29 | WHEN the window starts with `activation-marker` saved as off, THE window SHALL run it. | auto: `runs the window marker whatever was saved` |
| AC-30 | WHERE the page is 480, 900 or 1400 px wide, THE lighthouse SHALL NOT overlap the name, the tabs or the search field. | live: `the lighthouse leaves the settings header free` |
| AC-31 | WHEN a feature is switched on in Vivaldi, THE scene SHALL run, keep the size of its card and end on the still drawing. | live: `a feature scene plays in the settings page` |

AC-14 follows the new FR-10, and AC-19 also holds for the new styles. AC-15 and AC-16 keep their checks:
the text on the header is measured against the ground and the beam, and the feature cards count among those
that must not overlap.

### What else changes

- "The content lies on one rounded panel" of [After](#after) gives way to the tide.
- "Drawing the effect of each feature" leaves [Out of scope](#out-of-scope).
- 075/FR-18: the features of a group are a grid of cards, no longer one card of rows.

### Out of scope

- Motion in the Look tab, in the header and in the tide.
- Scenes that show the real tabs, favorites or workspaces of the user.
- Names and explanations other than the two above.

### Open questions of this amendment

- [x] **Q-5. May the scenes last longer than the 220 ms of NFR-4?** At 220 ms a scene is a flash and does
  not explain the feature.
  - *Recommendation:* yes, up to 2 seconds, only in answer to an action.
  - Answered (Tore, 2027-01-02): yes, as proposed.
- [x] **Q-6. Does "Window marker" leave the list, and run also for those who switched it off?** Without the
  second part, they could not switch it on again.
  - *Recommendation:* yes to both.
  - Answered (Tore, 2027-01-02): yes, as proposed.
- [x] **Q-7. Are the two new names and explanations right?**
  - *Recommendation:* yes, as written.
  - Answered (Tore, 2027-01-02): yes, as proposed.
