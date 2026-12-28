# 121 Sea marks in the quiet moments

| | |
|---|---|
| Status | Implemented |
| Phase | 3 |
| Owner | Tore |
| Approved | Tore, 2026-12-28 (in chat: "approviamo", then the chart marks chosen on the mockup) |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

VivArcDi keeps Arc's behavior and takes a face of its own from the sea, drawn like a nautical chart:
few thin marks, only where there is nothing to read past them. The everyday tab list stays as it is.

## User stories

- **US-1.** As a user, I want empty places to look made on purpose, so that I know nothing is broken.
- **US-2.** As a user, I want to recognize VivArcDi without anything getting in the way of my tabs.

## Expected behavior

A mark is a small line drawing (a buoy, a spyglass, a lighthouse) in the color of the text around it,
so it follows every skin, the one made of the Vivaldi theme colors included. It is still: it never moves.

It appears in these moments:

- the empty archive, a buoy on the water above "No archived tabs";
- a folder panel search with no result, a spyglass above "No match";
- the top of VivArcDi Settings, a lighthouse beside the name of the page.

It never appears in the tab list, the Favorites grid, the space header, menus or dialogs. The folder
icons of [095](../095-sea-folder-icons/spec.md) stay as they are.

## Requirements

### Functional

- **FR-1.** VivArcDi draws the marks from one shared set, used by every place that shows one.
- **FR-2.** The marks appear only in the moments listed above.
- **FR-3.** A mark takes `currentcolor` and has no color of its own.
- **FR-4.** A mark is decoration: it is hidden from assistive technology and takes no focus or click.

### Non-functional

- **NFR-1.** Marks are inline vector shapes: no image file, no network, no animation.
- **NFR-2.** A panel with a mark still fits where it fits today.

## Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-1 | WHILE the archive is empty, THE archive panel SHALL show a mark above its text. | auto: `the empty archive shows a sea mark` |
| AC-2 | WHEN a folder panel search has no result, THE panel SHALL show a mark above its text. | auto: `a search with no result shows a sea mark` |
| AC-3 | WHEN VivArcDi Settings opens, THE heading SHALL show a mark. | live: `the settings heading shows a sea mark` |
| AC-4 | THE marks SHALL take the color of the text around them and be hidden from assistive technology. | auto: `a sea mark has no color of its own and is hidden from readers` |
| AC-5 | WHILE the tab bar shows tabs, folders and Favorites, THE tab list SHALL contain no mark. | live: `the tab list shows no sea mark` |

## Out of scope

- Animations, backgrounds, gradients and textures.
- New folder icons, the app icon, the installer window.
- A first run or onboarding screen: it does not exist yet.

## Open questions

- [x] Q-1. Which drawing where? The nautical chart set of the [mockup](https://claude.ai/artifact/NskahbBkMKiU6xoCdXNv1J):
  buoy, spyglass, lighthouse; the spyglass replaces a magnifying glass,
  more of the sea (Tore, 2026-12-28).
- [x] Q-2. Are these three moments enough? Yes (Tore, 2026-12-28).
- [x] Q-3. May the words take a light sea tone? No, the texts stay (Tore, 2026-12-28).
