import { LabelKeys } from '../../../core/browser/LinkLabels.js';
import type { LinkLabels } from '../../../core/browser/LinkLabels.js';
import type { IconPicker } from '../../../shared/icons/IconPicker.js';

export const ICON_TITLE = 'Icon';

const FOLDER_ATTRIBUTE = 'data-vivarcdi-folder-id';

export interface FolderIconsDependencies {
  /** The element that holds the rows of the section. */
  section: () => Element;
  picker: Pick<IconPicker, 'pick'>;
  labels: Pick<LinkLabels, 'get' | 'set'>;
}

export class FolderIcons {
  #deps: FolderIconsDependencies;

  /**
   * The command `Change Icon…` of a folder: opens the picker beside the row with the symbols only,
   * and stores the symbol the user chooses as the icon of the folder's label. Reset, shown only
   * while the folder has an icon, removes the icon and leaves the rest of the label. Closing the
   * picker changes nothing.
   *
   * @param dependencies Everything it collaborates with.
   */
  constructor(dependencies: FolderIconsDependencies) {
    this.#deps = dependencies;
  }

  /**
   * @param folderId The bookmark id of the folder.
   */
  public async change(folderId: string): Promise<void> {
    const anchor = [...this.#deps.section().children].find((row) => row.getAttribute(FOLDER_ATTRIBUTE) === folderId);
    if (anchor === undefined) {
      return;
    }
    const key = LabelKeys.bookmark(folderId);
    const result = await this.#deps.picker.pick({
      anchor: anchor as HTMLElement,
      tabs: ['icons'],
      title: ICON_TITLE,
      resettable: this.#deps.labels.get(key)?.icon !== undefined,
    });
    if (result !== null && 'reset' in result) {
      await this.#deps.labels.set(key, { icon: null });
    } else if (result !== null && 'icon' in result) {
      await this.#deps.labels.set(key, { icon: result.icon });
    }
  }
}
