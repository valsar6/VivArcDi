import { DomDocument, DomNode, asElement } from '../core/dom.js';
import { BrowserPrefs } from '../../src/core/browser/BrowserPrefs.js';
import type { PrefsApi } from '../../src/core/browser/BrowserPrefs.js';
import { Logger } from '../../src/core/support/Logger.js';
import { SkinChoice } from '../../src/modules/sidebarlook/SkinChoice.js';
import type { PageAddress } from '../../src/settings/PageAddress.js';
import { SettingsChoices } from '../../src/settings/SettingsChoices.js';
import type { DiagnosticSource, SettingsServices } from '../../src/settings/SettingsServices.js';
import { SilentSink } from '../loader/fakes.js';
import { OutcomeStorage } from '../modules/today/fakes.js';

export class FakeAddress implements PageAddress {
  public change: () => void = () => undefined;

  constructor(public id = '') {}

  public read = (): string => this.id;
  public replace = (id: string): void => void (this.id = id);
  public onChange = (listener: () => void): void => void (this.change = listener);
}

export interface SectionSetup {
  host: DomNode;
  element: HTMLElement;
  sink: SilentSink;
  storage: OutcomeStorage;
  sets: Array<{ path: string; value: unknown }>;
  services: SettingsServices;
}

export interface SectionOptions {
  prefs?: PrefsApi | undefined;
  diagnostic?: DiagnosticSource;
  priv?: boolean;
}

export const settle = async (): Promise<void> => {
  for (let turn = 0; turn < 10; turn += 1) {
    await Promise.resolve();
  }
};

export function sectionSetUp(options: SectionOptions = {}): SectionSetup {
  const host = new DomNode('div', new DomDocument());
  const sink = new SilentSink();
  const storage = new OutcomeStorage();
  const logger = new Logger('test', sink);
  const sets: Array<{ path: string; value: unknown }> = [];
  const priv = options.priv ?? false;
  const recording: PrefsApi = {
    get: (_key, callback): void => callback({ value: undefined }),
    set: (change): void => void sets.push(change),
  };
  const prefs = 'prefs' in options ? options.prefs : recording;
  const services: SettingsServices = {
    choices: new SettingsChoices(storage, priv),
    prefs: new BrowserPrefs(prefs),
    storage,
    diagnostic: options.diagnostic ?? { read: () => Promise.resolve(undefined) },
    skin: SkinChoice.of(storage, logger),
    priv,
    logger,
  };
  return { host, element: asElement(host), sink, storage, sets, services };
}
