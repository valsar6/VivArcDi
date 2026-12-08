# 093 Site controls open the site info: design

| | |
|---|---|
| Status | Approved |
| Approved | Tore, 2026-12-06 (Q-1 to Q-4 answered as recommended in the spec) |
| Spec | [spec.md](spec.md) |
| Amended by | [096 design](../096-site-controls-panel/design.md) (2026-12-08): the site-controls button opens the 096 panel; the live scenario of AC-8 is now `site controls open their panel in the expanded compact bar` (`site-controls-open-their-panel-in-the-expanded-compact-bar.live.ts`), and `AddressEditTrigger` also ignores the focus of a control. The section "Live scenario (AC-8)" is history. |

Written after the spec was `Approved`. It says **how**; the spec says **what**. Decisions not reopened here: a
fixed interval of 300 ms restarted by every ignored press (Q-1), `:not(:first-child)` for `addressFieldBox` (Q-2),
both fixes (Q-3), a new live scenario (Q-4).

Checked in the code on 2026-12-06 (the doubts of the spec):

- `tabAddressField` is `[data-name="AddressField"]` in the tab bar (`src/selectors/8.1.json:52`) and the 078 design
  records the same element as `div.UrlBar-AddressField[data-name=AddressField]` (078 design, "The native
  `SiteInfoButton`"). The field the trigger and the info button use is that element:
  `AddressActionSet.#find` reads `tabAddressField` (`AddressActionSet.ts:144`) and `AddressEditPopupWindow.#addInfo`
  passes the anchor to `AddressEditInfoButton` as `parent` (`AddressEditPopupWindow.ts:117-121`). So the info
  button is a direct child of `.UrlBar-AddressField`, a sibling of the two `.toolbar-insideinput` boxes, not a
  child of the right box. This is proven by the code and the 078 record, not by a new lab probe; the SelectorCheck
  task (T2) measures it on the lab.
- The ignore selector of the trigger covers `.SiteInfoButton`, `.BookmarkButton`, `[data-vivarcdi-address-actions]`
  and `[data-vivarcdi-address-edit-info]`; the press on our site controls button is inside the group, so it is
  ignored.

## What changes

| File | Change |
|---|---|
| `src/modules/addressactions/popups/AddressEditTrigger.ts` | `IGNORE_FOCUS_MS`; the mark lasts the interval; cleared on open |
| `src/selectors/8.1.json` | `addressFieldBox` ends with `:not(:first-child)` |
| `tests/live/scenarios/` | one new scenario file, spec `093` |
| `tests/live/selector-states.json` | no change: `addressFieldBox` already maps to `address-in-tab-bar` |

No new class, file in `src/`, listener, observer or option (NFR-1).

## AddressEditTrigger (FR-1 to FR-3)

```ts
export const IGNORE_FOCUS_MS = 300;
```

The interface of `AddressEditTriggerDependencies` does not change. `timers` stays the way tests control the
interval (`ManualTimers`).

Rules, replacing the "next task" rule of the [082 design](../082-address-edit-popup/design.md):

- `#markIgnored()`: cancels a timer in flight, sets `#ignored = true` and starts one timer of `IGNORE_FOCUS_MS`
  that clears the mark (was `0`). A second ignored press therefore restarts the interval (AC-4).
- `#onFocus`: unchanged shape. It returns when `isOpen()` is true, when the field does not contain the target, or
  when `#ignored` is set; otherwise it calls `open(field)`. The mark is not consumed by a `focusin`: a second
  `focusin` inside the interval is ignored as well.
- `#clearMark()` (new private method): `#cancel()` and `#ignored = false`. It is called by the timer callback, by
  `stop()` (replaces the two lines it has today), and just before `dependencies.open(field)` in `#onPress` and in
  `#onFocus` (the panel opens, AC-3).
- The panel closing is not seen by the trigger (it has no hook for it); a mark set while the panel is open dies
  with the interval, and `#onFocus` returns on `isOpen()` anyway. This is the one reading of "or closes" in FR-3:
  the mark never outlives its press by more than the interval.
- The focus shortcut of Vivaldi has no press before it, so `#ignored` is false and the panel opens (AC-2). The
  300 ms is eight times the measured gap (37 ms) and shorter than a person's reach for the shortcut after a click.
- Logging: none, as today.

Call sites: none change (`AddressEditPopupWindow` builds the trigger with the same dependencies).

## The selector addressFieldBox (FR-4, FR-5)

```text
:is(.toolbar-tabbar-before, .toolbar-tabbar-after) .UrlBar-AddressField > .toolbar-insideinput:not(:first-child)
```

The field holds, in order, the left box (`.toolbar-insideinput`, first child), `.UrlBar-UrlFieldWrapper` and the
right box (`.toolbar-insideinput`); our info button is a `button` appended last. The left box is the first child,
so `:not(:first-child)` selects the right box only and keeps selecting it with the info button after it. The
`:is(...)` scope is unchanged, so the main bar field still does not match (078 design).

Why the group left the DOM: `KeptElement.sync` removes its element when `parent()` is `null`
(`src/core/dom/KeptElement.ts:73-75`); with the old selector `parent()` was `null` once the info button was last.
FR-5 needs no code beyond the selector: with the parent found, `sync` only appends the group when it is not the last
child, and 082's `visibility: hidden` rule hides it while the panel is open.

Risk: a Vivaldi version that puts a third `.toolbar-insideinput` after the right box would match two nodes;
`document.querySelector` takes the first, which would be the right box in the known structure. The selector check
(T2) proves it matches one visible element on the lab before the change is kept, and 070 keeps guarding the
structure.

## Test mapping

All `auto:` names are verbatim from the spec.

| AC | Test (verbatim) | File |
|---|---|---|
| AC-1 | `address edit trigger ignores a focusin that follows an ignored press within the interval` | `tests/modules/addressactions/popups/AddressEditTrigger.test.ts` |
| AC-2 | `address edit trigger opens on a focusin with no recent ignored press` | same |
| AC-3 | `address edit trigger clears the ignored mark and its timer` | same |
| AC-4 | `address edit trigger restarts the interval on a second ignored press` | same |
| AC-5 | `address field box selector does not use last-child` | `tests/modules/addressactions/AddressFieldBox.test.ts` (new) |
| AC-6 | `address actions keep their parent while the panel info button is in the field` | same |
| AC-7 | `address actions group stays in the dom while the address panel is open` | `tests/modules/addressactions/AddressActionBar.test.ts` |
| AC-8 | live: `site controls open the site info in the expanded compact bar` | `tests/live/scenarios/site-controls-open-the-site-info-in-the-expanded-compact-bar.live.ts` (new) |
| AC-9 | live: the four existing scenarios, unchanged | `site-controls-...`, see below |

The existing test `address edit popup opens over the pill without moving the layout` stays green: it clears the
mark with `timers.fire()`, which works with any delay.

### Test bodies

- AC-1: with `ManualTimers`, start the trigger, press `siteInfo` (ignored), assert one pending timer with
  `delayMs === IGNORE_FOCUS_MS`; the first task has passed (nothing fires), then `focus(input)`: `opened` is empty.
- AC-2: (a) `focus(input)` with no press: opened once; (b) press an ignored control, `timers.fire()`, `focus(input)`:
  opened once.
- AC-3: press an ignored control, fire the timer: the mark and the timer are gone (`pending.size === 0`, a
  `focus(input)` opens). Then press again, `stop()`: `pending.size === 0` and no event opens. Then press again and
  open the panel by a `focus` of another path (set `ignored` off through a `fire`, then open): after `open` there is
  no pending timer. Cover the `open` branch with a press on the input (not ignored) preceded by an ignored press:
  the timer is cancelled when `open(field)` is called.
- AC-4: press an ignored control, remember the handle, press another ignored control: the first handle is no longer
  pending, exactly one timer pending with `delayMs === IGNORE_FOCUS_MS`.
- AC-5: read `src/selectors/8.1.json` with `node:fs` (path from `import.meta.url` or the test layout used by the
  repo), assert `addressFieldBox` is a string without `:last-child` and with `:not(:first-child)`.
- AC-6: a small test helper `matchesRightBox(node, siblings)` evaluates the two pseudo-classes used by the real
  selector string (extracted from the JSON; the helper throws on any other pseudo-class so a later selector change
  fails the test). A fake field with children `[left box, wrapper, right box, info button]`: only the right box
  matches. This stands in for a CSS engine that the repo does not have; the proof on the real DOM is T2 and AC-8.
- AC-7: `AddressActionBar` with `parent` returning the right box found by the helper of AC-6, and a field to
  which the test appends the info button after `start()` (then triggers the watched change): the group is still
  a child of the right box, and its element is the same object (not rebuilt). If the fakes allow driving
  `AddressActions.start` with `addressEdit` on and a real `pointerdown`, the implementer may put the test there
  instead; the name stays.

## Live scenario (AC-8)

`tests/live/scenarios/site-controls-open-the-site-info-in-the-expanded-compact-bar.live.ts`, `spec: '093'`, name
`site controls open the site info in the expanded compact bar`.

- Setup: `withAddressInTabBar`, then the compact bar as the 080 scenarios do (`compactBar.ts`: `barWidth`,
  `dragBarTo`, `NARROW_PREF`, `WIDTH_PREF` and `addressPopups.ts` `hoverNarrowBar`); restore the preferences in
  `finally`. `waitForButtons` first.
- Steps: `hoverNarrowBar`; click `${TAB_BAR_FIELD} ${GROUP} ${SITE_BUTTON}`; wait for `${TAB_BAR_FIELD}
  ${SITE_INFO_POPUP}` and for `aria-expanded="true"` of the native button; read, in this order, that the address
  panel is not open (`[data-vivarcdi-popup="address"]`, `PANEL` of `addressEdit.ts`, is absent) and that the
  group is present; `press('Escape')`, wait for the popup to go; the group is present again.
- The failure messages say which of the four facts failed (site info, panel, group before Escape, group after).
- Also read that the click happened with `hoverNarrowBar` effective (the bar not `narrow`), so a scenario that
  silently ran without the expanded state fails instead of passing.

## AC-9

No code. The four scenarios (`popup follows its button while the list scrolls`, `popup window is placed for the
right, compact and bottom bars`, `site info popup floats above the page`, `site settings window is visible with a
narrow bar`) keep their specs and names. The proof is a green lab run of those four after T3; failures that remain
must name another cause (the `[bottom]` and `[right]` cases recorded in 082 and 080 are other defects).

## Docs

`docs/architecture.md` (the `address-actions` row): add [093](../093-site-controls-focus/spec.md) to the spec
column. No other doc names the ignored mark or the selector.

## Version

Branch `fix/site-controls-focus`, patch bump (CONTRIBUTING, branches table): read the version on `main` right
before bumping (0.81.4 at this writing, so 0.81.5 if nothing merged) in `package.json` and
`installer/vivarcdi/__init__.py`.

## Risks

- A slow machine delays the `focusin` beyond 300 ms: the panel opens as today; the interval is one constant.
- A genuine focus shortcut within 300 ms of a press on our controls is swallowed: accepted (spec, Q-1).
- The `address-in-tab-bar` state must hold the info button's absence (the panel is closed), so the selector check
  cannot prove the info-button case; AC-6 and AC-8 do.
