# 107 Arc integrations

| | |
|---|---|
| Status | Draft |
| Phase | 5 |
| Owner | Tore |
| Approved | – |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

[Arc Integrations](https://arc.net/integrations) bring 17 web tools into the browser: calendars and
mail in the sidebar, notification badges, Picture in Picture for videos and meetings, and previews of
recent items. Only Google Meet is covered today ([054](../054-call-pip/spec.md),
[072](../072-call-pip-participants/spec.md)). This spec lists the other 16 as one catalog, so that each
can be decided, split into its own spec or refused, one by one. Nothing here is built until Tore
approves it.

## User stories

- **US-1.** As an Arc user moving to Vivaldi, I want the tools I use every day to show up in the
  sidebar the way they did in Arc, so that I do not open a tab to see my next meeting or my unread mail.
- **US-2.** As a user, I want to turn each integration on or off, so that the sidebar shows only what I use.
- **US-3.** As a user, I want an integration to need no more access than the site it belongs to, so that
  VivArcDi never holds my passwords or tokens.

## Expected behavior

Each integration has a demo GIF on its Arc page (a still image for Twitter and WhatsApp). The GIFs are
linked below from Arc's own server, not copied into this repository. What follows is what the frames
show; the Arc pages give only a one-line description, so nothing else is claimed.

Most integrations share two patterns, described once and then referred to:

- **Popover (P1).** A Favorite tile or a pinned row of the site opens a dark popover next to it. The
  popover is a scrollable list of items, each with a title and a relative time ("3 minutes ago"), and a
  round **+** button at its bottom right to create a new item. Clicking an item opens it in a tab. The
  tile or the row can carry a short caption (a countdown such as "in 37m", "Event in 9m", "1 Recent").
- **Badge (P2).** A small dot at the bottom right of a Favorite tile tells that the site has something
  unread.

| # | Integration | In Arc | Pattern |
|---|---|---|---|
| 1 | Google Calendar | The day's meetings in a popover, join a meeting. | P1, day view |
| 2 | Notion Calendar | Same as Google Calendar. | P1, day view |
| 3 | Outlook Calendar | Same as Google Calendar. | P1, day view |
| 4 | Gmail | Unread emails in a popover, compose a new one. | P1 |
| 5 | Outlook Mail | Same as Gmail. | P1 |
| 6 | Notion | Recently accessed pages, create a document. | P1 |
| 7 | Confluence | Recently accessed pages, create a document. | P1 |
| 8 | Google Docs | The default for "New Note". | Command bar |
| 9 | Word Docs | The default for "New Note". | Command bar |
| 10 | Twitter (X) | A dot for unread notifications. | P2 |
| 11 | WhatsApp | A dot for unread messages. | P2 |
| 12 | YouTube | The video floats in Picture in Picture on a tab switch. | PiP |
| 13 | Spotify | A mini player in the sidebar. | Mini player |
| 14 | Linear | Recently visited issues, create an issue. | P1 |
| 15 | GitHub | Recent pull requests in a popover. | P1 |
| 16 | Figma | Recently visited files, create a file. | P1 |

Google Meet, the 17th, is [054](../054-call-pip/spec.md) and [072](../072-call-pip-participants/spec.md).

## What the demos show

### Google Calendar

![Arc: Google Calendar](https://cdn.sanity.io/images/e5fj2khm/arc-net/cb590eb46eada731e9aebdb7d6c60dc58e517c2d-1920x1200.gif)

[Arc page](https://arc.net/integrations/google-calendar) · The Favorite tile of Calendar shows a caption of when the page was last read ("2m ago"). Clicking or pointing at it opens a dark popover with the day as a timeline: hours down the left, one block per event ("Squash", "Dinner with Ishan", "Sauna"), a gear and a **+** at the bottom. The pointer over a block highlights it.

### Notion Calendar

![Arc: Notion Calendar](https://cdn.sanity.io/images/e5fj2khm/arc-net/a3cdf15a1227ce43bb56585c5b81c39e718c72b0-800x500.gif)

[Arc page](https://arc.net/integrations/notion-calendar) · Same popover as Google Calendar, on a Notion Calendar tile that shows "in 37m" (the countdown to the next event). Hovering a block shows a tooltip with its name.

### Outlook Calendar

![Arc: Outlook Calendar](https://cdn.sanity.io/images/e5fj2khm/arc-net/02ea78592342656b308011fbce83a95590abd427-1920x1200.gif)

[Arc page](https://arc.net/integrations/outlook-calendar) · Here the calendar is a pinned row with the caption "Event in 9m" and an X on hover; pointing at the row shows a tooltip "Event in 9m" and opens the day popover with a gear and a **+**.

### Gmail

![Arc: Gmail](https://cdn.sanity.io/images/e5fj2khm/arc-net/270c4ebddb9f1d1e78f0d05dae84b874cc0f86a8-1920x1200.gif)

[Arc page](https://arc.net/integrations/gmail) · The Gmail Favorite tile opens a dark popover listing unread emails: sender, time ("22h"), subject and the first line. The list scrolls; **+** composes a new email. Clicking a message opens it in a tab.

### Outlook Mail

![Arc: Outlook Mail](https://cdn.sanity.io/images/e5fj2khm/arc-net/98a75f1de2751675afe9c741624a0dc81e799d61-1920x1200.gif)

[Arc page](https://arc.net/integrations/outlook-mail) · The same email popover from a pinned row captioned "1 Recent". Clicking a message shows a loading page, then the message in a tab.

### Notion

![Arc: Notion](https://cdn.sanity.io/images/e5fj2khm/arc-net/adc332f2d2b2c84980a90f3d3c232063b6c00fa7-1920x1200.gif)

[Arc page](https://arc.net/integrations/notion) · A pinned row of the site ("work") opens, on hover, a popover of recently accessed pages with their icon, title and "9 minutes ago"; it scrolls, and **+** creates a document.

### Confluence

![Arc: Confluence](https://cdn.sanity.io/images/e5fj2khm/arc-net/1214bb271dbffa1629af292bb05b754477baad15-1920x1200.gif)

[Arc page](https://arc.net/integrations/confluence) · The Confluence tile opens a popover of recent pages (a meeting, a retrospective, API documentation, a priority matrix); clicking one opens the page in a tab; **+** creates a page.

### Google Docs

![Arc: Google Docs](https://cdn.sanity.io/images/e5fj2khm/arc-net/b996325915a9b6e65d380997cc63889b64939009-1920x1200.gif)

[Arc page](https://arc.net/integrations/google-docs) · In the command bar, typing "note" offers **New Note**, with a shortcut and a "New Note (in Split)" variant. Choosing it opens a new Google Docs document in a tab, "Untitled document", at once. The same list offers "View Easels & Notes…", which is an Easel and stays out of scope.

### Word Docs

![Arc: Word Docs](https://cdn.sanity.io/images/e5fj2khm/arc-net/4148af2e4e8a7980826390a225dc5a2abcc373e7-1920x1200.gif)

[Arc page](https://arc.net/integrations/word) · The same command bar flow: **New Note** opens a new Word document, "Document4.docx", in a tab. The default notes app is the one the user picked.

### Twitter (X)

![Arc: Twitter (X)](https://cdn.sanity.io/images/e5fj2khm/arc-net/449253cd1dc52c67dc1a508018661dafd7a2ea96-1920x1200.jpg)

[Arc page](https://arc.net/integrations/twitter-x) · A still image: the Favorite tile of X has a small dark dot at its bottom right, next to the tiles of Slack and Linear.

### WhatsApp

![Arc: WhatsApp](https://cdn.sanity.io/images/e5fj2khm/arc-net/e461c3e4fc425acd04579e11e437804d7b759557-1920x1200.jpg)

[Arc page](https://arc.net/integrations/whatsapp) · A still image: the Favorite tile of WhatsApp has a red dot at its bottom right, next to Gmail and Calendar.

### YouTube

![Arc: YouTube](https://cdn.sanity.io/images/e5fj2khm/arc-net/b9eb744acd2ac32a349056c30237e753f145358a-1920x1200.gif)

[Arc page](https://arc.net/integrations/youtube) · A YouTube video plays in its tab, whose row shows a speaker icon. Switching to another tab leaves the video floating in a small Picture in Picture window at the bottom right of the page, and it keeps playing. The window shows the video and the speaker; the Vivaldi limits on a gesture are the ones of [054](../054-call-pip/spec.md).

### Spotify

![Arc: Spotify](https://cdn.sanity.io/images/e5fj2khm/arc-net/a34629be387c5064cd640ba85705dddd3169a811-1920x1200.gif)

[Arc page](https://arc.net/integrations/spotify) · A mini player sits at the bottom of the sidebar, above the row of buttons: the Spotify icon, previous, pause or play, next and mute. When the track changes, a caption bar over it shows "title · artist" with an X. It appears on any tab, not only on Spotify.

### Linear

![Arc: Linear](https://cdn.sanity.io/images/e5fj2khm/arc-net/bf5612ad739395bce35e4ca81e810e219fc262ac-1920x1200.gif)

[Arc page](https://arc.net/integrations/linear) · The Linear tile opens a popover of views: "My issues", "Engineering › Active issues", "Marketing › Active issues", with their time. Clicking one opens that view in a tab; **+** creates an issue.

### GitHub

![Arc: GitHub](https://cdn.sanity.io/images/e5fj2khm/arc-net/1369cb4df858f716c965f88aefbe53b0d9d3a980-1920x1200.gif)

[Arc page](https://arc.net/integrations/github) · The GitHub tile (a spinner while it loads) opens a popover of recent pull requests, each with its status mark (✓ or ✗), title and date. Clicking one opens it in a tab; the tile then shows a dot.

### Figma

![Arc: Figma](https://cdn.sanity.io/images/e5fj2khm/arc-net/81c00ce176cd41a179b14c180a0e74b3c309198b-1920x1200.gif)

[Arc page](https://arc.net/integrations/figma) · The Figma tile opens a popover with "Recents and Sharing", "Drafts", "The Browser Company" and "Recently viewed", each with its time; **+** creates a file.

## Requirements

### Functional

- **FR-1.** Each integration is a module of its own, off until the user turns it on in the VivArcDi
  Settings, and the list is the one above.
- **FR-2.** An integration reads only what its site shows in a tab the user already has open or opens
  on request; it stores no credential and calls no service other than the site's own.
- **FR-3.** When the page of an integration is not reachable (signed out, offline), its item shows that
  state and Vivaldi keeps working.
- **FR-4.** Calendars, mail, Notion, Confluence, Linear, GitHub and Figma (pattern P1) open a popover
  from their Favorite tile or pinned row, with a list of items, their relative time, a **+** to create
  an item and a click that opens the item in a tab.
- **FR-5.** A calendar popover shows the day as a timeline with its events, and the tile shows the
  countdown to the next one.
- **FR-6.** Twitter (X) and WhatsApp (pattern P2) show a dot on their Favorite tile while the site has
  something unread.
- **FR-7.** "New Note" in the command panel ([023](../023-command-panel/spec.md)) opens a new document
  of the notes app the user chose, Google Docs or Word.
- **FR-8.** A YouTube video that plays in a tab keeps playing in a floating Picture in Picture window
  when the user switches tab, within what Vivaldi allows ([054](../054-call-pip/spec.md)).
- **FR-9.** While a Spotify tab plays, a mini player at the bottom of the sidebar shows previous,
  play or pause, next and mute, and the title and the artist when the track changes.
- **FR-10.** Where Vivaldi already does what an integration does (its own calendar, mail panel, media
  controls or Picture in Picture), the spec of that integration says what is reused and what is added.

### Non-functional

- **NFR-1.** No integration runs in a private window.
- **NFR-2.** An integration that cannot be built without a credential or a server of VivArcDi moves to
  "What will never come" with its reason, instead of being built halfway.

## Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-1 | WHEN Tore approves this spec THE catalog SHALL be split into one spec per integration, or each integration SHALL be moved to "What will never come" with its reason. | manual |
| AC-2 | WHEN an integration is off THE interface SHALL show nothing of it. | manual |
| AC-3 | IF an integration needs a credential of the user THEN it SHALL NOT be built. | manual |
| AC-4 | WHEN the user opens the popover of a P1 integration THE module SHALL list recent items with their relative time and a **+** button. | manual |
| AC-5 | WHEN the user clicks an item of a popover THE module SHALL open it in a tab. | manual |
| AC-6 | WHEN the user opens a calendar popover THE module SHALL show the day's events on a timeline. | manual |
| AC-7 | WHILE a Favorite tile of X or WhatsApp has something unread THE module SHALL show a dot on it. | manual |
| AC-8 | WHEN the user runs "New Note" THE module SHALL open a new document of the chosen notes app. | manual |
| AC-9 | WHEN the user leaves a tab with a YouTube video playing THE module SHALL float it in Picture in Picture. | manual |
| AC-10 | WHILE Spotify plays THE module SHALL show the mini player with its four controls and the current track. | manual |

## Out of scope

- Google Meet ([054](../054-call-pip/spec.md), [072](../072-call-pip-participants/spec.md)).
- Easels and Notes ("View Easels & Notes…"), see [What will never come](../../docs/not-yet.md#what-will-never-come).
- Anything Arc does on its own servers.

## Open questions

- [ ] **Q-1.** For each integration, what does Vivaldi already do (calendar, mail, Notion, media
  controls, Picture in Picture), and does it cover the gap? Decided spec by spec with Tore.
- [ ] **Q-2.** Does the popover open on hover or on click? The frames show the pointer on the tile before
  it appears; this is measured when the first spec is written.
- [ ] **Q-3.** Which data can a page-only module read (unread count, recent items, events) without a
  sign-in of its own?
- [ ] **Q-4.** The GIFs are Arc's: linked, not copied. Frames for the manual may be redrawn as mockups.

## Decisions

- Catalog (2026-12-12, Tore): each integration becomes its own spec when it is explored; this file
  keeps the shared patterns and the demos.
- Details beyond the demo GIFs of the Arc pages are not researched now (2026-12-12, Tore).

## References

- [Arc Integrations](https://arc.net/integrations) and the page of each integration under
  `arc.net/integrations/<name>`.
