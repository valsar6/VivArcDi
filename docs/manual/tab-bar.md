# The tab bar

[Back to the manual](README.md)

In Arc the sidebar is the browser: the sites you always use at the top, then the space you are in,
its folders and pinned pages, and below a line the pages you opened today. VivArcDi builds the same
order inside Vivaldi's vertical tab bar.

![The tab bar at rest, then the pointer resting on a Favorite, a folder and a pinned tab](images/vivarcdi/tab-bar-tour.gif)

1. [Favorites](#favorites)
2. [Space header](#space-header)
3. [Folders](#folders), with the [folder panel](#folder-panel)
4. [Pinned tabs](#pinned-tabs)
5. **+ New Tab**, the [+ menu](#the--menu) and the Today tabs, see
   [Today archive](today-and-keyboard.md#today-archive)
6. The [Library](#library) button

Turn on the vertical tab bar first: Settings > Tabs > Tab Bar Position > **Left**. Each Vivaldi
workspace plays the part of an Arc space.

### A tab bar at the top or at the bottom

The sections above are made for a column. With the tab bar at the top (Vivaldi's default) or at the
bottom, VivArcDi does not draw the Favorites grid, the space header, the folders, the + row or the private
window banner: the bar shows your tabs as Vivaldi draws it, with the address field and the + menu of
VivArcDi where you have put them. Move the bar between a side and the top or the bottom in Settings >
Tabs > Tab Bar Position and the sections leave or return at once, with no restart. An address field in
such a bar shows all its buttons: Translate while Vivaldi offers it, copy link, the pinned extensions
and site controls; only a narrow bar on the left or on the right keeps site controls alone.

Save what you are writing in a page before you move the bar from the right to the left: Vivaldi reloads
the open tabs, and they need to be opened again; see the
[known problems](../compatibility.md#known-problems).

The icons at the right of the sidebar's address field share one size and one step. **Translate** comes
first while Vivaldi offers it for the page, lights up as **Show original** while the page is translated
and brings the original back when clicked; turn it off with the `translate` option of
`address-actions`. **Copy link** copies the address of the active tab and confirms it. While the
address is open, **Copy link** stays beside the site information icon and copies the page's address
without closing the field or taking its focus. The bookmark button leaves the sidebar's address bar,
while Cmd/Ctrl+D still saves the page to the workspace's folder; the bookmark button of a bar at the
top or at the bottom does not change.

Click the address to edit it: it opens over the page as a wide rounded panel, with the whole address
selected, a lens at its start, a wave of the accent color at its bottom and Vivaldi's suggestions inside.
With the bar at the bottom of the window the panel grows upward. Escape, Tab or a click outside closes it.
The small lighthouse at its end opens the site information, and Vivaldi's warning of a page that is not
secure stays visible at the start.

### The extensions in the site controls

The site controls button opens a panel about the site: a lighthouse, the hostname and whether the
connection is secure, then the page actions, your extensions and the settings of the site.

Click an extension to run it; its popup opens under the button. Right-click it to pin it to the address
field, to turn it off or to open its options. Pinned extensions come first. The ones that are turned off are
folded under **Turned off**; a click on one, shown gray and crossed, opens the same menu, with **Turn on**. An
extension that has no icon shows a small island. **Manage** beside the title opens Vivaldi's extensions page.

Each permission of the site is a switch, and the ad and tracker blocking has four levels. When a change needs
the page again, **Reload** appears; **Reset** gives the site the default settings back. **Cookies and site
data** is at the bottom of the panel. On Linux it opens VivArcDi's dialog with the cookies and storages of the
site: **Clear site data** removes them and reloads the page, and **All site data** opens Vivaldi's on-device
site data page. Back, Escape or a second click closes the dialog and leaves the panel open.

## Favorites

The Favorites are a grid of square tiles at the top of the tab bar, at most three columns, the same in
every workspace.

![Clicking three Favorites, unloading one with a middle click, then loading it again](images/vivarcdi/favorites.gif)

- **Choose them.** Make a bookmark folder named `Favorites` and put the sites in it. The order of the
  bookmarks is the order of the tiles. Without that folder, the first pinned tabs of the workspace
  become the tiles.
- **Open one.** Click a tile. The first time it opens as a hidden pinned tab of the workspace; after
  that the click brings you back to it. Each workspace keeps its own tab for each Favorite.
- **Browse away.** A link followed inside a Favorite's tab changes what the tab shows, not the
  bookmark. The tile keeps its favicon, and a click on it activates the tab without resetting it.
- **Unload it.** Middle click, Cmd/Ctrl+W or the close button unload the tab instead of closing it.
  The tile stays, dimmed, and a click loads the bookmark's page again.
- **Add one by dragging.** Take a tab from the list or from the pinned rows and release it over the
  grid. The tiles move apart to leave a gap where it will land, and a new tile appears there with the
  page's icon, the same in every workspace. The tab stays open as the tab of that Favorite. The
  `Favorites` folder is created if it does not exist. A page that is already a Favorite stays as it
  is.
- **Add the first one.** While there are no tiles, drag a tab of today or a link row just above the
  space header. An invisible strip there opens to the height of a tile; release the tab on it and the
  page becomes the first tile. Once a tile exists, the strip is gone and you drop on the grid.

  ![Mockup: a Today tab dragged above the space header becomes the first tile](images/mockups/first-tile.gif)
- **Reorder by dragging.** Drag a tile and keep it over the grid: its place closes and the tiles
  open a gap where it will land. Release it there and the order stays in every workspace, after a
  restart and on the devices that sync the bookmarks, because it is the order of the `Favorites`
  folder.
- **Take one out by dragging.** Drag a tile out of the grid and release it. Below the separator the
  page becomes a Today tab at that place; on a folder, between folder rows or on the space header it
  becomes a link of the workspace. The tile disappears from every workspace and the page is never
  lost. Released outside the tab bar, nothing changes.
- **See what you drag.** While a tab, a link row or a tile is dragged over the tab bar, a white pill
  with its icon and title follows the pointer and the place it came from fades.
- **Untile or pin from the menu.** Right-click a tile: **Untile tab** puts the page back as the first
  tab of today and removes the tile from every workspace; **Pin tab** makes it a link of the
  workspace's folder.
- **Menu of a tile.** Right-click a tile for the same items as a [link row](#folders), without
  **Move to**: **Copy Link** copies the saved address and shows a toast, **Edit Pinned Page** opens
  **Edit…** to type the address the tile opens first or **Replace Pinned URL with Current** to take the
  address of the open tab, **Open in Split View** shows the page of the tile beside the selected tab,
  and **Duplicate** adds a closed copy right after the tile. A tile is one bookmark, so these changes
  show in every workspace.
- **Open a tile as a web panel.** Right-click a tile and choose **Open as web panel**: the page
  appears in Vivaldi's side panel in its mobile layout, as if you had added it with the **+** of the
  panel bar. A tile whose page is already a panel shows **Show web panel**, which brings it up. To
  remove a panel use Vivaldi's panel bar where it shows, otherwise Quick Commands > **Customize
  Panels**.

![Mockup: a Today tab dragged between two tiles becomes a Favorite](images/mockups/drag-tab-to-favorites.gif)

The active tile is a light pill; dimmed tiles are unloaded or not open yet in this workspace.

### Split view by drag

Drag a link of your folders or a Favorites tile over the page to see both pages at once. Near an edge of the
page an area shows where the page will go: release on the left or right edge to put the two side by side, on
the top or bottom edge to put one above the other.

- **What happens to the link or tile.** It stays where it is. Its open tab goes into the split; without one, the
  page opens there, as with a click.
- **A split that is already open.** The page joins it at the end where you drop it: left or right of pages side
  by side, above or below pages in rows. A split holds at most four pages.
- **When no area shows.** Nothing is dropped in the middle of the page, on a split of four, on a split that mixes
  rows and columns, or when the page is already on screen.
- **Change your mind.** Press Escape, or release anywhere but on an area.
- **Tabs of today** keep Vivaldi's own areas, which appear when you drag a tab of the list over the page.

To turn it off, use **Drag to split view** in the [settings page](settings.md).

### Unread dot

Sites such as X, WhatsApp, Slack or Discord put a count in the page title, for example `(3) Home / X`.
With **Unread dot** on, a Favorite tile or a pinned tile whose open tab has such a count shows a small dot
at its bottom right, in the theme's accent colour. The dot goes away as soon as the count leaves the title;
clicking the tile does not clear it. Only the tabs of the current workspace count, a tab that Vivaldi has
unloaded shows no dot, and nothing shows if Vivaldi's own count detection is off. The rows of the tab list
keep Vivaldi's own number. The option is off by default: turn it on in the **Features** tab of the
[settings page](settings.md#sections); it applies when the window starts again. In a private window no dot
is shown.

## Space header

A row between the Favorites and the folders shows the icon and name of the workspace Vivaldi shows, the one
its workspace button names. The sidebar follows it: when you close the last tab of a workspace and Vivaldi
stays there, the row, the pinned tiles, the Favorites and Clear stay on that workspace.

![Clicking the header collapses the folders into it and clicking again expands them, then the workspace menu switches to another workspace](images/vivarcdi/space-header.gif)

- Click it to collapse the workspace: the folders show only the links that have an open tab, and
  unloaded pinned tabs hide. Click again to open it. Each workspace remembers its state.
- Rest the pointer on it to show `+`, which adds a folder.
- Right click it for a menu with **New Folder**, the same as `+`, and **Live Folders** › **GitHub**,
  which adds a [live folder](live-folders.md) of your pull requests. **Edit Theme Color…** opens the
  [color of the workspace](#theme-color).
- Rename the workspace and change its icon from Vivaldi's workspace menu; the row follows.

### Theme color

Each workspace can have its own color, like an Arc space: the tab bar, the frame around the page and the
bottom bar take it, so you see where you are without reading a name. Right click the space header and
choose **Edit Theme Color…**. A panel opens beside the tab bar, and everything you do in it shows at once.

![Mockup: Edit Theme Color in the space header menu, then three colors](images/mockups/theme-color.gif)

- **Auto**, **Light** or **Dark** at the top: Auto follows the light or dark theme of Vivaldi.
- Drag the handle in the color area. `+` adds a second and a third color, which make a gradient, and `−`
  takes one away.
- The swatches are ready-made colors; the arrows beside them show the other pages.
- One slider sets how strong the color is, the other adds grain, like paper.
- **Reset color** gives the workspace back the colors of the [sidebar look](#the-arc-look).

The arrow keys move the focused handle and the sliders. Escape or a click outside closes the panel and
keeps the color. The text turns light or dark by itself so that it stays readable. Switching workspace fades
from one color to the other, unless your system asks for less motion.

The tabs outside every workspace have a color of their own too. With [sync](sync.md) on, the colors of the
workspaces reach your other computers. The start page and the web pages do not change. It needs the sidebar
look; turn it off with **Colors for each workspace** in the settings page
([spec 019](../../specs/019-space-theme-color/spec.md)).

## Folders

Each workspace shows its own bookmark folder in the tab bar, as Arc spaces show their folders.
By default it is `VivArcDi/<workspace name>` in your bookmarks, made the first time you add something.
You can point a workspace at any existing folder in `config.json` (see the
[options in config.json](settings.md#options-in-configjson)).

![Opening a folder, clicking one of its links, then closing it with the link row still below](images/vivarcdi/folders.gif)

- **Open and close** a folder with a click. Subfolders open inside their parent, and the state
  survives a restart.
- **Open a link** with a click. Its row becomes its tab: one extra step of indentation marks it as
  open, with no dot, and it stays visible below its folder when you close the folder, as in Arc. The
  tab is hidden from Vivaldi's own tab list, so the list holds only the pages you opened outside the
  Favorites, pinned tabs and folders.
- **Close a link** with the rounded **minus** on hover: its tab closes, the row returns to its folder
  as an ordinary bookmark without the extra indent, and the bookmark stays. Cmd/Ctrl+W and Vivaldi's
  menu close it for real too.
- **Close a folder's links** with the same **minus** on the folder row while its links are open: their
  tabs close and the folder closes again, without removing the folder or its bookmarks.
- **Scroll** the column as one list, as in Arc: the top of the sidebar (the navigation buttons, the
  address field and the Favorites) and its bottom (Library, the space switcher and the new tab button)
  stay fixed, and only the folders and the Today tabs between them scroll together, however long the
  folders are. With a short list the bottom stays at the bottom edge. The scroll bar is thin, runs only
  beside the list and shows only while you scroll.

A folder can hold folders: each level is indented a little more, folder names are bold and a click opens
or closes a nested folder as it does a top-level one. The icon you give a folder is kept by VivArcDi,
not by Vivaldi, and follows the folder to your other computer through [sync](sync.md#folder-icons).

A [live folder](live-folders.md) is a folder too: its row shows a small **LIVE** label after the name,
so you can see at a glance that it fills itself, and a screen reader reads its name as
`<name>, live folder`.

![A folder link opens beside the current page with Open in Split View in its menu](images/vivarcdi/split-view.webp)

Every change below is a real bookmark, so it shows in Vivaldi's Bookmarks panel:

![Clicking + on the space header, naming the folder, then dragging a tab onto it](images/vivarcdi/edit-folders.gif)

| To | Do |
|---|---|
| Add a folder | Rest the pointer on the space header and click `+`, then type the name |
| Add a folder inside a folder | Right-click the folder, at any level, and choose **New Nested Folder…**: `Untitled` appears at the end of the folder, which opens, ready to be named. On a folder at the last level shown (`maxDepth`, 3 by default) the item is listed but dimmed |
| Give a folder an icon | Right-click the folder and choose **Change Icon…**, then pick a symbol. The trash beside the title **Icon** gives the folder icon back; it shows only while the folder has an icon. After the base symbols the picker lists 26 sea symbols (an anchor, a wave, a shell, a pirate hat and more) under the heading **Sea**; they are chosen, shown and synced like the others |
| Rename a folder | Double click it, or right-click it and choose **Rename…** |
| Duplicate a folder | Right-click it and choose **Duplicate**: a closed copy, without tabs and with the same icons, appears right below it |
| Move a folder to another workspace | Right-click it, choose **Move to** and pick the workspace: the folder and its open tabs go there |
| Delete a folder | Right-click it and choose **Delete**: it goes to the Trash of the Bookmarks panel and its open tabs close |
| Move a tab into a folder | Drag the tab onto the folder row, onto the space header, or between two rows |
| Take a link out | Drag its row below the separator to make it a tab of today, or onto the Favorites grid to make it a Favorite |
| Pin a tab of today | Right-click it and choose **Pin tab** in Vivaldi's menu |
| Make a tab of today a tile | Right-click it and choose **Tile tab** |
| Keep a tile's site beside the page | Right-click the tile and choose **Open as web panel** |
| Put a link back among today's tabs | Right-click its row and choose **Remove pin** |
| Make a link a tile | Right-click its row and choose **Tile tab** |
| Rename a link or give it an icon | Right-click its row, then **Rename…** or **Change Icon…** |
| Rename or re-icon a tile | Right-click the tile, then **Rename…** or **Change Icon…** |
| Copy the address of a link | Right-click its row and choose **Copy Link** |
| Change the address a link opens first | Right-click its row, **Edit Pinned Page**, then **Edit…** (or **Replace Pinned URL with Current**) |
| Open a link beside the page you are on | Right-click its row and choose **Open in Split View**, or [drag it to an edge of the page](#split-view-by-drag) |
| Copy a link below itself | Right-click its row and choose **Duplicate** |
| Move a link to another workspace | Right-click its row, **Move to**, then the workspace or **New Space…**; click the toast to follow it |
| Keep the current page | Cmd/Ctrl+D adds it at the end of the workspace's folder; press it again to undo |
| Copy bookmarks in | Drag a bookmark or a whole folder from Vivaldi's Bookmarks panel onto the folders |

![Dragging a folder from Vivaldi's Bookmarks panel onto the folder rows, where it appears with its links](images/vivarcdi/copy-bookmarks.gif)

A deleted folder is not erased: restore it from the Trash in the Bookmarks panel. Moving folders stays in the Bookmarks panel.

### Folder panel

Rest the pointer on a closed folder: a panel opens next to the tab bar with a search field and every
link of the folder, the most recently opened first, each with the time since you last opened it. Type
to filter, use Up and Down, and press Enter or click to open. Esc closes the panel.
A search that finds nothing shows a spyglass above "No match".

![Resting on a closed folder opens its panel, typing narrows the links and Enter opens one](images/vivarcdi/folder-panel.gif)

## Pinned tabs

Pinned tabs are rows below the folders. Each workspace has its own.

![A pinned tab following a link, its minus clicked, the row unloaded, then reopened on its pinned page; the rows are shown with the Favorites grid turned off](images/vivarcdi/pinned-tab-unload.gif)

- A pinned tab remembers the page it was pinned with. Following a link inside it changes what it
  shows, not its own page; the favicon stays the same and there is no back arrow. Closing and
  reopening the tab loads its own page again. A tab pinned while it is still loading, or pinned on
  the start page, keeps the first web page it shows.
- The **minus** at the right end of the row is a small rounded badge with a dash, shown on hover of
  the row or tile only; its badge and colors appear when you hover the button itself. It,
  Cmd/Ctrl+W and the close affordance unload a pinned tab instead of closing it. The row stays,
  dimmed; a click loads its own page. **Close tab** and **Unpin tab** in the menu still close or
  unpin it. With the Favorites grid on, the same **minus** sits on the tile of the pinned tab.
- The row's menu has **Edit Pinned Page**, with **Replace Pinned URL with Current** and **Edit…**, to
  change the page it opens first. With the Favorites grid on, a right click on the tile of a pinned
  tab opens the row's menu.
- In a pinned tab, a link to another site opens in [Peek](peek.md), so the tab keeps its page; a link
  that asks for a new window opens in [Little Arc](little-arc.md).

## Library

At the bottom of the sidebar, in the place of the Archive icon, a books button named **Library**. In
Breaking wave it is the first button of the bottom row. A click opens a menu above it:

- **Archive**, the [archive panel](today-and-keyboard.md#today-archive); Cmd/Ctrl+Shift+A opens it
  directly too;
- **Bookmarks**, **Downloads**, **History**, **Notes**, **Reading list** and **Window**, Vivaldi's own
  panels;
- **Web panels**, one item per web panel with its icon and name, under that heading; the group is left
  out when you have none;
- **VivArcDi Settings**, with the icon of the current wave and its
  [wave picker](settings.md#the-library-item).

An item opens its panel or page and closes the menu. A panel that is already open is marked with a
check: choose it again to close it. The arrow keys move between the items, Home and End go to the ends,
Enter or Space chooses, and Escape or a click outside closes the menu without opening anything.

Where Library is shown, Vivaldi's panel bar of icons is hidden and the sidebar is one column. An open
panel still slides in beside the page and fills the width Vivaldi gives it; with no panel open the
column takes no room. With the tab bar at the top, at the bottom or hidden, and in a private window,
there is no Library and the panel bar stays as Vivaldi draws it. In a private window Library belongs
to [incognito mode](incognito.md) and opens Vivaldi's Downloads panel.

Turn the `single-column` feature off in [VivArcDi Settings](settings.md#sections) to get the panel bar
and the Archive icon back.

## The + menu

Where Vivaldi shows the **+ New Tab** button (the Still water, Swell and Breaking wave layouts, and a
horizontal tab bar), a click opens a menu above it:

- **New tab** opens a tab, as the button did before;
- **New folder** adds a folder to the current workspace, with its name ready to type, as the `+` on the
  space header does (see [Folders](#folders));
- **New space** opens Vivaldi's new-workspace form, with the name left to you.

The arrow keys move between the items, Enter or Space chooses, and Escape or a click outside closes the
menu. While the `single-column` feature is on, **+ New Tab** is reachable with Tab, also after Vivaldi
redraws it; Enter or Space opens the same menu. A modified or non-primary click stays Vivaldi's:
Alt-click still reopens the closed tab, and Cmd/Ctrl+T still opens a tab directly. With the default
layout (no wave) or Ripple, Vivaldi shows no **+ New Tab** button, so there is no menu.

## Names and icons

Rows and tiles show the title and favicon of the page. Arc lets you shorten the name and pick an icon,
and VivArcDi keeps both with the link, so they survive a restart and show in every workspace.

- **Rename.** Right-click a link row or a tile and choose **Rename…**: the title becomes a field with
  the text selected. Enter saves, Esc cancels, and a click elsewhere saves. Saving an empty name brings
  back the page title. A tile edits the name in a field under its icon, and shows the name when you
  rest the pointer on it for three seconds.
- **Choose an icon.** **Change Icon…** opens a popover beside the row with two tabs. `Emoji` has a
  search field, focused, and a scrolling grid of emoji with the category buttons at the bottom; typing
  filters the grid. `Icons` has the same line symbols as the folder menu, with the sea symbols under the heading **Sea**. The chosen emoji or symbol
  replaces the favicon, and **Reset** brings back the page title and the favicon together.
- **Refresh the favicon.** **Refresh favicon** in the picker reads the icon of the site again, for a
  site that changed it, and clears the chosen emoji.
- **A tile made from a pinned tab** can be renamed and re-iconed too, even though it has no bookmark.
- **The name follows Vivaldi Sync.** A name set on one computer shows on the others after a sync. The
  icon stays on the computer where you chose it, for now.

The rename never changes the address of the link, and Vivaldi's own Bookmarks panel keeps the original
title.

## No duplicate tabs

When you type in a new tab the address of a Favorite, a pinned tab or a folder link of the workspace,
VivArcDi takes you to that tab instead of opening a second copy, like Arc's "Switch to Tab". The empty
new tab closes.

## The Arc look

The **sidebar look** module gives the tab bar Arc's style: rows without a background at rest, a light
pill for the active tab, Favorites tiles on a light veil, a thin line above the Today tabs, aligned with the row icons, with **Clear** fading in while the
pointer is in the tab bar, and hidden while there is no Today tab ([spec 067](../../specs/067-clear-line-and-titles/spec.md),
[spec 069](../../specs/069-clear-like-arc/spec.md)), Today
titles centered in their row, a scroll bar that shows only while scrolling, and the workspace color behind the tab bar. Choose the colors with the
`palette` option. This is the sidebar look ([spec 028](../../specs/028-arc-sidebar-look/spec.md)), and
the [Arc Light theme](../../specs/029-arc-light-theme/spec.md) extends it to the rest of Vivaldi.

The switch **Colors from the Vivaldi theme**, in the **Look** tab of VivArcDi Settings,
gives the tab bar and the sidebar the space, the pill and the text of the active Vivaldi theme instead
of a palette, and follows a change of theme without a restart ([spec 120](../../specs/120-vivaldi-skin/spec.md)).
A workspace with its own [theme color](#theme-color) keeps it. The grey text of the sidebar is
readable on every look, and the active row of a folder shows the same pill as an active Today row.

Hovering a row shows Arc's `×` on the close button of an open tab: a dark glyph on row hover, with a
light rounded badge when you point at the button itself. The pinned row's minus uses the same badge.
A title reaches the row's end while its control is hidden and gives up the control's space when the
row is hovered, as in Arc.

![Mockup: hover on rows, then the palettes powder, lagoon and arclight](images/mockups/sidebar-look.gif)
