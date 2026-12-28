import { ModuleRegistry } from '../core/boot/ModuleRegistry.js';
import { ActivationMarker } from './ActivationMarker.js';
import { AddressActions } from './addressactions/AddressActions.js';
import { CallPip } from './callpip/CallPip.js';
import { CopyUrl } from './copyurl/CopyUrl.js';
import { BookmarkFolders } from './folders/BookmarkFolders.js';
import { DragSplit } from './dragsplit/DragSplit.js';
import { FavoritesGrid } from './favorites/FavoritesGrid.js';
import { FolderPreview } from './folderpreview/FolderPreview.js';
import { Incognito } from './incognito/Incognito.js';
import { LittleArc } from './littlearc/LittleArc.js';
import { LiveFolders } from './livefolders/LiveFolders.js';
import { Peek } from './peek/Peek.js';
import { PinnedTabs } from './pinned/PinnedTabs.js';
import { ReopenPinned } from './reopen/ReopenPinned.js';
import { ColumnScroll } from './columnscroll/ColumnScroll.js';
import { SettingsPage } from './settingspage/SettingsPage.js';
import { SidebarLook } from './sidebarlook/SidebarLook.js';
import { SpaceTheme } from './spacetheme/SpaceTheme.js';
import { SingleColumn } from './singlecolumn/SingleColumn.js';
import { SpaceHeader } from './spaceheader/SpaceHeader.js';
import { UnreadDot } from './unreaddot/UnreadDot.js';
import { TodayArchive } from './today/TodayArchive.js';
import { ToolbarWaves } from './toolbarwaves/ToolbarWaves.js';
import { WorkspaceLabel } from './workspacelabel/WorkspaceLabel.js';
import { WorkspaceSync } from './workspacesync/WorkspaceSync.js';

/**
 * Builds the registry of every module that ships with VivArcDi.
 * New modules are added here.
 *
 * @returns A registry with all built-in modules.
 */
export function createDefaultRegistry(): ModuleRegistry {
  return new ModuleRegistry().register(ActivationMarker).register(FavoritesGrid).register(Peek).register(PinnedTabs).register(ReopenPinned).register(BookmarkFolders).register(LiveFolders).register(FolderPreview).register(TodayArchive).register(CopyUrl).register(CallPip).register(SpaceHeader).register(Incognito).register(LittleArc).register(SidebarLook).register(SpaceTheme).register(ColumnScroll).register(WorkspaceSync).register(ToolbarWaves).register(WorkspaceLabel).register(AddressActions).register(SettingsPage).register(SingleColumn).register(UnreadDot).register(DragSplit);
}
