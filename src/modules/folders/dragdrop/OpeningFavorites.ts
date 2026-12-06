import type { OpenFolders } from '../tree/OpenFolders.js';
import type { AddPlace, AddResult, CopyResult, WorkspaceFavorites } from '../favoritelinks/WorkspaceFavorites.js';

type Adding = Pick<WorkspaceFavorites, 'add' | 'addLink' | 'copy' | 'take'>;

export interface OpeningFavoritesDependencies {
  favorites: Adding;
  openFolders: Pick<OpenFolders, 'open'>;
  /** Draws the section again from the bookmarks. */
  redraw: () => void;
}

export class OpeningFavorites implements Adding {
  #deps: OpeningFavoritesDependencies;

  /**
   * The favorites the drops write to: after a tab, a link or a bookmark dropped on a folder row was
   * written, that folder opens, at any depth. A drop that wrote nothing leaves the folder as it is.
   * The rows are drawn at once, with no animation, which only a click starts.
   *
   * @param dependencies Everything it collaborates with.
   */
  constructor(dependencies: OpeningFavoritesDependencies) {
    this.#deps = dependencies;
  }

  /** @see WorkspaceFavorites.add */
  public async add(tab: chrome.tabs.Tab, place: AddPlace = {}): Promise<AddResult> {
    return this.#opened(await this.#deps.favorites.add(tab, place), 'added', place);
  }

  /** @see WorkspaceFavorites.addLink */
  public async addLink(page: { title: string; url: string }, place: AddPlace = {}): Promise<AddResult> {
    return this.#opened(await this.#deps.favorites.addLink(page, place), 'added', place);
  }

  /** @see WorkspaceFavorites.copy */
  public async copy(ids: string[], place: AddPlace = {}): Promise<CopyResult> {
    return this.#opened(await this.#deps.favorites.copy(ids, place), 'copied', place);
  }

  /** @see WorkspaceFavorites.take */
  public take(target: chrome.tabs.Tab | string): ReturnType<Adding['take']> {
    return this.#deps.favorites.take(target);
  }

  #opened<T extends string>(result: T, success: T, { parentId }: AddPlace): T {
    if (result === success && parentId !== undefined) {
      this.#deps.openFolders.open(parentId);
      this.#deps.redraw();
    }
    return result;
  }
}
