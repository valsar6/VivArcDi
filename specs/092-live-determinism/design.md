# 092 Deterministic live checks for popups, strip and compact bar: design

| | |
|---|---|
| Status | Approved |
| Spec | [spec.md](spec.md) |
| Approved | Tore, 2026-12-06 (in chat) |
| Covers | The whole spec: FR-1 to FR-7, NFR-1 to NFR-3 and AC-1 to AC-11, with the answers Q-1 to Q-5. Implementation may start |

The change is in the lab harness and its scenarios only (NFR-1): `scripts/live/Report.ts`,
`scripts/live/ExtensionPinner.ts`, `scripts/live/cli.ts` and `tests/live/`. Nothing under `src/`,
`package.json` or the installer changes. Each new behavior is a small pure function in its own file
under `tests/live/scenarios/`, tested without a browser, and the shared helpers call it.

## Approach

```text
closePopup / closeWindow ──> closeBy(gestures) ──> CloseOutcome ──> expectClosed ──> error in the scenario
hiddenReason ──> facts read in the page ──> classifyHidden(facts) ──> message or null
inCompact ──> keepingToolbars(toolbars, body) ──> restore the wave and the lists in finally
          └─> waitForGroup(driver, toolbars) ──> error with the lists read back
strip checks ──> stripReading() at the start ──> stripDiffers(reference, now) ──> both numbers
ExtensionPinner ──> note callback ──> Report.addNote ──> note under the table
```

### What the code does today (verified on `a05fa628`)

| Question of the spec | Finding | Where |
|---|---|---|
| Do the three scenarios already take a reference at the start? | In part. `bookmark popup floats above the page` and `popup window keeps the sidebar still` take `sidebarRects` (column, strip, bar) once per placement, after `scrollColumn` or `hoverNarrowBar` and with no wait for the layout to settle. `nothing is left over after a popup closes` takes no strip reference at all: it compares scroll state and the floating marks only | `bookmark-popup-floats-above-the-page.live.ts:17-19`, `popup-window-keeps-the-sidebar-still.live.ts:36-39`, `nothing-is-left-over-after-a-popup-closes.live.ts:15-18` |
| Does any scenario read `--vivarcdi-strip-overflow`? | No. `grep` finds the name only in `src/` (`StripOverflow.ts:7`, `column-scroll.scss:13`). The draft said "some checks read absolute values of the overflow"; that is not so | `tests/live`, `scripts/live` |
| `inCompact` (`addressPopups.ts:494-514`) | Confirmed. It writes the wave (`toolbars.choose`) and the lists (`toolbars.write`), and its `finally` restores the two preferences and the pointer only. It waits once for `${TAB_BAR_FIELD} ${GROUP}` with the default wait of `waitForElement`, and measures nothing before `check` | `addressPopups.ts:500-509` |
| `hiddenReason` (`addressPopups.ts:286-306`) | Confirmed. The last branch says "shows ... so a clip hides it" for any hit that is not the popup, including `nothing` when the centre is outside the window (`elementFromPoint` returns `null` there) | `addressPopups.ts:304` |
| `closePopup` and `closeWindow` | Both end in `.catch(() => undefined)` and return `void`; no caller reads a result, so a changed return type breaks none of the 17 callers | `addressPopups.ts:440-443`, `popupWindows.ts:175-180` |
| The unit test of a live helper | `tests/live/SettingsShortcut.test.ts` imports a helper from `scenarios/` and passes a cast fake `Driver`; the new tests follow it | `tests/live/SettingsShortcut.test.ts:1-28` |

## New files and changes

### `tests/live/scenarios/closeOutcome.ts` (new)

```ts
export type Gesture = 'Escape' | 'synthetic press' | 'driver click';

export interface StayedOpen {
  kind: string;
  rect: Rect | null;
}

export interface CloseOutcome {
  closed: boolean;
  gesture: Gesture | null;
  tried: Gesture[];
  stayed: StayedOpen | null;
}

export interface Attempt {
  gesture: Gesture;
  run: () => Promise<void>;
}

export async function closeBy(
  attempts: Attempt[],
  gone: () => Promise<boolean>,
  stayed: () => Promise<StayedOpen>,
): Promise<CloseOutcome>;
export function describeClose(outcome: CloseOutcome): string;
export function expectClosed(outcome: CloseOutcome, what?: string): void;
```

- `closeBy` runs the attempts in order. Each `run` is followed by `.catch(() => undefined)`, then `gone()`
  is awaited; at the first `true` it returns `{ closed: true, gesture, tried, stayed: null }`, with
  `tried` holding the gestures up to and including that one. When none works it returns
  `{ closed: false, gesture: null, tried: all, stayed: await stayed() }`. It never throws (FR-1); a
  failing `stayed()` gives `{ kind: 'unknown', rect: null }`.
- `describeClose` words the outcome: `closed by Escape`, `closed by synthetic press after Escape`,
  `still open: address popup at {"left":..} after Escape, synthetic press, driver click`.
- `expectClosed` does nothing for a closed outcome. Otherwise it throws
  `the <kind> popup would not close (<what>): still open at <rect JSON> after <tried, joined by ", ">`
  (AC-3, FR-2). `what` defaults to `after the close`.

### `closePopup` in `addressPopups.ts`

Returns `Promise<CloseOutcome>`. One attempt: `Escape` through `driver.press('Escape')`. `gone` is
`driver.waitFor(!document.querySelector(ANY_POPUP), POPUP_WAIT_MS)` turned into a boolean. `stayed` is
`{ kind: 'address popup', rect: await rectOf(driver, ANY_POPUP) }`. AC-1.

### `closeWindow` in `popupWindows.ts`

Returns `Promise<CloseOutcome>`. Two attempts, in this order, the second always tried when the first
leaves the popup open (Q-2):

1. `synthetic press`: `driver.evaluate(PRESS(driver.selector('tabStrip')))`, as today.
2. `driver click`: `clickOutside(driver, 'strip')`, a real mouse sequence of the driver on the strip.

`gone` waits `GONE_WAIT_MS` for `!document.querySelector(popupCss(driver, kind))`. `stayed` is
`{ kind: `${kind} window`, rect: rectOf(popupCss) }`. After the outcome it still runs
`leaveBar(driver).catch(() => undefined)` and `pause(ANIMATION_MS)`, as today. AC-2.

`expectGone(driver, kind, how)`, which the 081 scenarios call after their own gesture (a click on the page,
the close button), reports a popup that stays open through the same schema: one `closeBy` attempt named
`how` that does nothing, then `expectClosed(outcome, '<kind> window')`. The message is `the popup would
not close (<kind> window): still open: <kind> window at <rect JSON> after <how>`. The gestures of those
scenarios and the real click of `closeWindow` do not change. `Gesture` is a plain `string` for this
reason.

### `tests/live/scenarios/popupVisibility.ts` (new)

```ts
export interface PopupFacts {
  present: boolean;
  width: number;
  height: number;
  hiddenBy: string | null;
  centre: { x: number; y: number };
  window: { width: number; height: number };
  hit: string | null;
  hitInside: boolean;
}

export function popupFactsSource(css: string): string;
export function classifyHidden(facts: PopupFacts): string | null;
```

`hiddenReason(driver, css)` in `addressPopups.ts` becomes
`classifyHidden(await driver.evaluate<PopupFacts>(popupFactsSource(css)))`. The expression reads the
popup box, walks the ancestors for `visibility`, `opacity` and `display` as today (`hiddenBy` holds the
text of the old message), reads `innerWidth` and `innerHeight`, and describes the hit as
`tag#id.class` (`hit: null` when `elementFromPoint` returns nothing; `hitInside` is
`popup.contains(hit)`). `classifyHidden` answers the first matching case, in this order (FR-3):

| Case | Message |
|---|---|
| not in the DOM | `the popup is not in the DOM` |
| width or height under 1 | `the popup has no size: <w>x<h>` |
| an ancestor hides it | `the popup is hidden by <hiddenBy>` |
| centre `x < 0`, `y < 0`, `x >= window.width` or `y >= window.height` | `the centre of the popup (<x>,<y>) is outside the window (<w>x<h>)` |
| `hit` is `null` inside the window | `nothing is at the centre of the popup (<x>,<y>) inside the window (<w>x<h>)` |
| `hit` is not inside the popup | `the centre of the popup (<x>,<y>) is covered by <hit>, so a clip or another element hides it` |
| otherwise | `null` |

Coordinates are rounded. "A clip" appears only in the last message (AC-4, AC-5).

### `tests/live/scenarios/keepToolbars.ts` (new)

```ts
export interface ToolbarKeeper {
  read(): Promise<ToolbarLists>;
  marker(): Promise<string | null>;
  choose(wave: string): Promise<void>;
  write(lists: ToolbarLists): Promise<void>;
  restore(lists: ToolbarLists): Promise<void>;
}

export async function keepingToolbars<T>(keeper: ToolbarKeeper, body: () => Promise<T>): Promise<T>;
export async function waitForGroup(
  driver: Pick<Driver, 'waitForElement'>,
  keeper: Pick<ToolbarKeeper, 'read' | 'marker'>,
  css: string,
  buttons?: string[],
): Promise<void>;
```

`Toolbars` already has these methods, so it is passed as is. `keepingToolbars` reads `marker()` and
`read()` first, runs `body`, and in a `finally` puts them back: when the marker is `null` or
`still-water` it calls `restore(lists)`; otherwise `choose(marker)` then `write(lists)`. The restore
never throws (`.catch(() => undefined)`), so the original error of `body` is the one the scenario sees
(AC-6, FR-4, NFR-3).

`waitForGroup` calls `driver.waitForElement(css)`, then `driver.waitForElement(`${css} ${button}`)` for
each of `buttons`; on failure it throws
`the address action group is missing after the lists were written: lists <JSON of read()>, wave <marker or "none">`
or, for a button, `the address action button <selector> is missing after the lists were written: ...`
(AC-7).

### `inCompact` in `addressPopups.ts`

The body keeps its steps (leave the bar, choose the wave, write the lists, set the two preferences,
wait for the narrow width) inside `keepingToolbars(toolbars, ...)`, with the existing `try/finally`
for the preferences inside it. The wait for the group becomes `waitForGroup(driver, toolbars,
`${TAB_BAR_FIELD} ${GROUP}`, [COPY_BUTTON, SITE_BUTTON])` (the buttons are drawn a moment after the group)
followed by `settle(driver)`, then `check()`. The function is not exported:
its two behaviors are proved through the two helpers above.

### `tests/live/scenarios/stripReading.ts` (new)

```ts
export interface StripReading {
  strip: Rect;
  overflow: number | null;
}

export async function stripReading(driver: Driver): Promise<StripReading>;
export function stripDiffers(reference: StripReading, now: StripReading): string[];
```

`stripReading` reads `rectOf(driver, driver.selector('tabStrip'))` and the `--vivarcdi-strip-overflow`
custom property of the column (`driver.selector('tabsContainer')`, as `StripOverflow` writes it) with
`parseFloat(getComputedStyle(column).getPropertyValue(...))`, `null` when it is not set.
`stripDiffers` compares the four edges and the overflow with `TOLERANCE` (`column.ts:3`) and returns one
line per difference with both numbers, for example
`the strip bottom was 882 and is 802; --vivarcdi-strip-overflow was 695 and is 775` (one line for the
edges, one for the overflow). AC-8.

### The three scenarios (amended)

In each placement run, after the setup and `settle(driver)`, the scenario takes
`const reference = await stripReading(driver)` and adds `...stripDiffers(reference, await
stripReading(driver))` to the problems it already collects.

| Scenario | Change |
|---|---|
| `bookmark popup floats above the page` | `settle` before `before` and the reference; compare while the popup is open; keep `closePopup` in the `finally`, keep its outcome and call `expectClosed(outcome, 'bookmark popup')` after the `finally` |
| `popup window keeps the sidebar still` | the same after `hoverNarrowBar`; `expectClosed(outcome, \`${kind} window\`)` after the `finally` |
| `nothing is left over after a popup closes` | a reference before the popup opens; after the close and `settle` compare again and add the lines to `problems`; `expectClosed(outcome, \`${name} popup\`)` |

`expectClosed` runs after the `finally`, so an error of the check is never replaced by it. Their `spec`
and names do not change (the catalog test maps one name to one spec, see Decisions).

### `tests/live/scenarios/the-strip-returns-to-its-size-after-each-popup-closes.live.ts` (new, `spec: '092'`)

```text
withLongList > withAddressInTabBar > inPlacement('left') >
  scrollColumn(30); settle; reference = stripReading
  for round 1..3, for each of [extension window, site window, bookmark popup]:
    open; afterOpen/settle; close; expectClosed; settle; now = stripReading; stripDiffers(reference, now)
```

The extension and the site popups use `openWindow` and `closeWindow` of `popupWindows.ts`, the bookmark
popup uses `openBookmark` and `closePopup`. The scenario needs the fixture extension, like 081. A
difference is thrown as
`product defect, not a scenario leftover: after round <n> of the <popup>: <lines>`. `ROUNDS = 3` (Q-3).
AC-9.

### `tests/live/scenarios/the-compact-bar-shows-the-address-actions-on-every-entry.live.ts` (new, `spec: '092'`)

```text
withAddressInTabBar > for entry 1..3: inPlacement(driver, 'compact', check)
check: waitForButtons(driver, ...); site-controls button inside the group exists and has a size
```

`inPlacement('compact')` runs `inCompact`, which now restores the wave and the lists, so each entry
starts from the same state. An error of an entry is rethrown as
`product defect, not a scenario leftover: entry <n> of 3: <message>` (the message of `waitForGroup` or
of the check). `ENTRIES = 3` (Q-3). AC-10.

`tests/live/scenarios/productDefect.ts` (`productDefect(where, detail)`) builds the "product defect, not a scenario
leftover" error for both scenarios; it was not named in the first version of this design.

### Report note (`scripts/live/`)

- `Report.addNote(text: string): void` keeps the notes in order without duplicates; `get notes()`
  returns a copy; `write` adds `notes` to `report.json`; `#markdown` prints, right after the table and
  before `## Console`, one line `Note: <text>` per note (a blank line before and after). A note is not a
  `CheckResult`, so `failed` and the exit code do not change (AC-11, Q-5).
- `ExtensionPinner` gets a fourth constructor parameter `note: (text: string) => void = () => undefined`.
  When the expression answers `unsupported` it calls `note('extensions are not pinned: popups open from
  the page')` next to the existing log line.
- `cli.ts` builds the `Report` first and passes `(text) => report.addNote(text)` to the pinner.

## Decisions taken by the design

| Topic | Decision |
|---|---|
| Names of the AC-8 checks | The `live:` names of the draft (`bookmark popup floats above the page`, `popup window keeps the sidebar still`) already belong to 080 AC-6 and 081 AC-13. `LiveChecks.test.ts` maps one name to one spec and would fail on a second spec. AC-8 is therefore proved by a unit test of the reading and its message; the scenarios apply it and keep their names and specs. Recorded in the spec under the criteria |
| AC-12 | Removed (Q-4). Each scenario compares with its own reading, so the result does not depend on the order; a check "alone against after the full order" is not a scenario but a comparison of two runs, which AC-8 makes unnecessary |
| Real click (Q-2) | Tried whenever the synthetic press leaves the popup open, never skipped; `closePopup` keeps Escape alone because Q-2 names `closeWindow` |
| Where a failed close is reported | `closePopup` and `closeWindow` stay silent and return the outcome; the five scenarios that expect a closed popup call `expectClosed`, so the failure is in the report as the scenario's error. The other callers are unchanged |
| Reference per placement | The reference is taken at the start of each placement run, not once per scenario, because the left, right and compact strips differ by design |
| Wave other than Still water | `keepingToolbars` puts the wave back through the service before the lists, so a lab started on another wave is not changed |
| Time | AC-9 is 3 rounds of 3 popups, about 30 s; AC-10 is 3 entries, about 15 s. Within NFR-2 |

## Evidenza del run lab

Two full `npm run live` runs, on 2026-12-06, with the lab copy of Vivaldi.

- Run 1 and run 2 on `7a28033d`: 18 scenarios pass and 9 fail in each run.
- On `2281091f`: 9 and 10 fail out of 28.
- AC-9 and AC-10 pass 3 of 3 repetitions.
- The new diagnostic messages (close outcome, hidden reason, missing address action group, strip reading
  with both numbers) appear in the failures.
- AC-2: in the probe, the real click of the driver on the page does not close the popup (open 3 of 3); the
  click on the strip does (3 of 3), but the synthetic press on the strip was always enough. AC-2 is left
  unchanged; see Q-6.
- The failures that remain belong to the scenarios of 080 and 081: compact with `siteControls` off, and the
  strip of -80px that depends on the order. They are product defects for a new spec (Q-1).

## Acceptance criteria to tests

| AC | Name (identical to the check) | File | Kind |
|---|---|---|---|
| AC-1 | `closePopup reports the gesture that closed the popup` | `tests/live/PopupClose.test.ts` | auto |
| AC-2 | `closeWindow reports a popup that stays open` | `tests/live/PopupClose.test.ts` | auto; also asserts the order press then driver click |
| AC-3 | `a popup that would not close is named in the error` | `tests/live/PopupClose.test.ts` | auto |
| AC-4 | `hiddenReason tells outside the window from a clip` | `tests/live/PopupVisibility.test.ts` | auto |
| AC-5 | `hiddenReason names the element that covers the popup` | `tests/live/PopupVisibility.test.ts` | auto |
| AC-6 | `inCompact restores the wave and the toolbar lists` | `tests/live/CompactEntry.test.ts` | auto, through `keepingToolbars` with a body that returns and one that throws |
| AC-7 | `inCompact names a missing address action group` | `tests/live/CompactEntry.test.ts` | auto, through `waitForGroup` |
| AC-8 | `a strip reading is compared with its reference and both numbers are reported` | `tests/live/StripReading.test.ts` | auto |
| AC-9 | `the strip returns to its size after each popup closes` | `tests/live/scenarios/the-strip-returns-to-its-size-after-each-popup-closes.live.ts` | live |
| AC-10 | `the compact bar shows the address actions on every entry` | `tests/live/scenarios/the-compact-bar-shows-the-address-actions-on-every-entry.live.ts` | live |
| AC-11 | `a lab without setOnToolbar adds a note to the report` | `tests/live/LabNotes.test.ts` | auto |

Details of the tests:

- AC-1: a fake `Driver` whose `press` records the key and whose `waitFor` resolves; the outcome is
  `closed`, `gesture: 'Escape'`, `tried: ['Escape']`; `describeClose` says `closed by Escape`.
- AC-2: a fake whose `waitFor` always rejects and whose `evaluate` answers the press and the rectangle;
  the call does not throw, the outcome is not closed with `tried: ['synthetic press', 'driver click']`,
  `stayed.kind` is `site window` and the rectangle is the one answered; a second case where the click
  closes it gives `gesture: 'driver click'`.
- AC-3: `expectClosed` on a closed outcome returns; on an open one it throws a message with `would not
  close`, the kind, the rectangle and every gesture tried.
- AC-4: facts with the centre at `(-12, 300)` in a `1280x800` window give a message with `outside the
  window`, `(-12,300)` and `1280x800`, and without `clip`.
- AC-5: facts with `hit: 'div.overlay'` inside the window give a message with `covered by div.overlay`;
  facts with the popup as the hit give `null`.
- AC-6: a fake keeper records calls. Marker `still-water`: `restore(lists)`. Marker another wave:
  `choose(wave)` then `write(lists)`. Both when the body returns and when it throws, and the thrown
  error is the one of the body.
- AC-7: a fake `waitForElement` that rejects and a keeper that answers the lists and a wave; the error
  contains `the address action group is missing after the lists were written`, the lists as JSON and the
  wave.
- AC-8: equal readings give `[]`; a strip whose bottom goes 882 to 802 and whose overflow goes 695 to
  775 gives lines with `882`, `802`, `695` and `775`; a missing overflow is worded as `unset`.
- AC-11: a fake page without `setOnToolbar` (`fakePage`), a pinner with a `note` callback and a real
  `Report` in a `tempDir()`. One note, `extensions are not pinned: popups open from the page`; in
  `report.md` it is after the table and before `## Console`; `report.failed` is `false`; with
  `setOnToolbar` present no note is added.

AC-9 and AC-10 are lab scenarios: they are listed by `tests/live/LiveChecks.test.ts` (`every live check
has a scenario`) as soon as the spec is `Approved`, which is why that test stays red until T7.
