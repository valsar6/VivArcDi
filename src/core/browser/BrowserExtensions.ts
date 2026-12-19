export interface ToolbarExtension {
  id: string;
  name: string;
  actionType: string;
  enabled: boolean;
  visible: boolean;
  badgeText: string;
  badgeTooltip: string;
  isOnToolbar?: boolean;
}

export interface ExecutedAction {
  popupUrl?: string;
}

export interface InstalledExtension {
  id: string;
  name: string;
  type: string;
  enabled: boolean;
  mayDisable: boolean;
  optionsUrl: string;
}

export interface ChromeManagement {
  getAll(callback: (list: InstalledExtension[]) => void): void;
  setEnabled(id: string, enabled: boolean, callback: () => void): void;
}

export interface ChromeManagementHost {
  management?: ChromeManagement | undefined;
  runtime?: { lastError?: { message?: string } | undefined } | undefined;
}

export interface ExtensionActionUtils {
  getToolbarExtensions(callback: (list: ToolbarExtension[]) => void): void;
  executeExtensionAction(id: string, windowId: number, callback: (result?: ExecutedAction) => void): void;
  showExtensionOptions(id: string, windowId: number): void;
}

export interface VivaldiExtensionsHost {
  extensionActionUtils?: ExtensionActionUtils | undefined;
}

export class BrowserExtensions {
  #chrome: ChromeManagementHost | undefined;
  #utils: ExtensionActionUtils | undefined;

  /**
   * The installed extensions, those of Vivaldi's toolbar and their actions. It is the only place
   * that touches `vivaldi.extensionActionUtils` and `chrome.management`.
   *
   * @param chromeApi The global `chrome` object, or undefined where it does not exist.
   * @param vivaldiApi The global `vivaldi` object, or undefined where it does not exist.
   */
  constructor(chromeApi: ChromeManagementHost | undefined, vivaldiApi: VivaldiExtensionsHost | undefined) {
    this.#chrome = chromeApi;
    this.#utils = vivaldiApi?.extensionActionUtils;
  }

  /**
   * @param chromeApi The global `chrome` object, or undefined where it does not exist.
   * @returns The extensions of the running window, with the global `vivaldi` object.
   */
  public static fromGlobals(chromeApi: ChromeManagementHost | undefined): BrowserExtensions {
    return new BrowserExtensions(chromeApi, (globalThis as { vivaldi?: VivaldiExtensionsHost }).vivaldi);
  }

  /**
   * @returns Whether both `chrome.management` and `vivaldi.extensionActionUtils` exist.
   */
  public available(): boolean {
    return this.#chrome?.management !== undefined && this.#utils !== undefined;
  }

  /**
   * @returns The extensions Vivaldi shows in its toolbar, in its order.
   * @throws {Error} When the api is not available or reports an error.
   */
  public toolbarExtensions(): Promise<ToolbarExtension[]> {
    return new Promise((resolve, reject) => {
      this.#require().utils.getToolbarExtensions((list) => this.#settle(list, resolve, reject));
    });
  }

  /**
   * @param id The extension id.
   * @param size The icon size in pixels.
   * @returns The URL of the icon of the extension, the closest declared size that is not smaller than `size`.
   */
  public iconUrl(id: string, size: number): string {
    return `chrome://extension-icon/${id}/${size}/2`;
  }

  /**
   * Runs the action of an extension in a window, as a click on its toolbar button does.
   *
   * @param id The extension id.
   * @param windowId The window in which the action runs.
   * @returns The popup of the action, if it has one: Vivaldi runs nothing then.
   * @throws {Error} When the api is not available or reports an error.
   */
  public execute(id: string, windowId: number): Promise<ExecutedAction> {
    return new Promise((resolve, reject) => {
      this.#require().utils.executeExtensionAction(id, windowId, (result) => this.#settle(result ?? {}, resolve, reject));
    });
  }

  /**
   * @returns Every installed item, themes and apps included, as `chrome.management.getAll` gives it.
   * @throws {Error} When the api is not available or reports an error.
   */
  public installed(): Promise<InstalledExtension[]> {
    return new Promise((resolve, reject) => {
      this.#require().management.getAll((list) => this.#settle(list, resolve, reject));
    });
  }

  /**
   * @param id The extension id.
   * @param enabled Whether the extension is to be on.
   * @returns Resolves when the extension is in that state.
   * @throws {Error} When the api is not available or reports an error.
   */
  public setEnabled(id: string, enabled: boolean): Promise<void> {
    return new Promise((resolve, reject) => {
      this.#require().management.setEnabled(id, enabled, () => this.#settle(undefined, resolve, reject));
    });
  }

  /**
   * Opens the options of an extension as Vivaldi does, in a new active tab. The call takes no
   * callback, so only a failure it reports at once is seen.
   *
   * @param id The extension id.
   * @param windowId The window that receives the tab.
   * @returns Resolves when Vivaldi has taken the call.
   * @throws {Error} When the api is not available or reports an error.
   */
  public showExtensionOptions(id: string, windowId: number): Promise<void> {
    return new Promise((resolve, reject) => {
      this.#require().utils.showExtensionOptions(id, windowId);
      this.#settle(undefined, resolve, reject);
    });
  }

  #settle<T>(value: T, resolve: (value: T) => void, reject: (error: Error) => void): void {
    const message = this.#chrome?.runtime?.lastError?.message;
    if (message === undefined) {
      resolve(value);
    } else {
      reject(new Error(message));
    }
  }

  #require(): { management: ChromeManagement; utils: ExtensionActionUtils } {
    const management = this.#chrome?.management;
    if (management === undefined || this.#utils === undefined) {
      throw new Error('the extension api is not available');
    }
    return { management, utils: this.#utils };
  }
}
