# Little Arc

[Back to the manual](README.md)

Little Arc is a small window for a quick lookup. It has no tab bar, no panels and no workspace
switcher: only back, an address pill and **Open in** a workspace.

![Cmd+Opt+N opens the command bar, the typed address opens the Little Arc window and the address pill is edited to another page](images/vivarcdi/little-arc.gif)

## Open it

- **Cmd+Opt+N** (Ctrl+Alt+N on Debian) shows the **command bar**, a light card over your window with
  a search field and a list. The page under it is not dimmed or blurred.

  ![Mockup: the command bar](images/mockups/little-arc-command-bar.png)

  - With the field empty, the list is the pages you visited last, newest first.
  - Type, and the first row is your text ("Search for ..." or "Open site"), followed by the best
    matches among your open tabs, bookmarks and history. The list has at most five rows.
  - Up and Down move the selection (it wraps around), or point at a row with the mouse. Enter or a
    click opens the row in a Little Arc window that is already loading. A text that is not an address
    is searched on DuckDuckGo.
  - Esc, the x button, a click outside the card or the shortcut again close the bar and open nothing.
    The click outside does not reach what is under the card.
  - With `commandBar` set to `false`, or if the bar cannot be shown, the shortcut opens an empty
    Little Arc window with the address field ready.
- A **link opened from another app**, such as Mail, Slack or Notes, opens in Little Arc instead of a
  tab of your main window.
- A **link that asks for a new window** (`target="_blank"`) in a pinned or Favorite page opens here;
  the row or tile it came from shows a small favicon of the page while the window is open.

Little Arc opens beside the vertical tab bar, so the sidebar stays visible: you can click another
tab while the page is open. If Vivaldi places the window over the sidebar anyway, VivArcDi moves it
once; if that is not enough, the main window stays in front so the sidebar stays clickable. The
Little Arc page, its bar and **Open in** are unchanged in either case.

Little Arc works while Vivaldi is open. A key that works from every app is not part of this version.

## Keep it or let it go

- **Open in** a workspace or Cmd/Ctrl+O turns the page into a tab of the workspace you used last and
  closes the small window.
- Esc in an empty address field, or Cmd/Ctrl+W, closes it and forgets the page.
- A Little Arc window nobody touched for six hours closes by itself.

The command bar, the size, the idle time and links from other apps are options of `little-arc`
([options in config.json](settings.md#options-in-configjson)).

## Light and dark

The bar and the frame of Little Arc and the command bar take their light or dark colors from the theme
in use, not from the system or from the website appearance.
