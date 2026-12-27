import type { BrowserPrefs } from '../../core/browser/BrowserPrefs.js';
import type { Logger } from '../../core/support/Logger.js';
import { ListComposer } from './ListComposer.js';
import { LAYOUT_BUTTONS } from './ToolbarButtons.js';
import { ToolbarListsPrefs } from './ToolbarListsPrefs.js';
import type { WaveFactory } from './WaveFactory.js';
import type { WaveMarker } from './WaveMarker.js';
import type { WaveState, WaveStore } from './WaveStore.js';
import type { ToolbarLists, WaveId, WaveStrategy } from './WaveStrategy.js';

/** How a choice is made: whether the user confirmed replacing lists that match no wave. */
export interface WaveChoice {
  readonly confirmed: boolean;
}

/** The five collaborators of the controller. */
export interface WaveDependencies {
  /** Vivaldi's preferences, which hold the two toolbar lists. */
  readonly prefs: BrowserPrefs;
  /** Keeps the chosen wave and the backup of the user's lists. */
  readonly store: WaveStore;
  /** Marks the body with the chosen wave. */
  readonly marker: WaveMarker;
  /** The waves, in display order. */
  readonly waves: WaveFactory;
  /** The module's logger. */
  readonly logger: Logger;
}

type WaveListener = (current: WaveId | null) => void;

const sameNames = (left: readonly string[], right: readonly string[]): boolean =>
  left.length === right.length && left.every((name, index) => name === right[index]);

const sameLists = (left: ToolbarLists, right: ToolbarLists): boolean => sameNames(left.before, right.before) && sameNames(left.after, right.after);

/** Decides the current wave, chooses a wave and follows the toolbar lists. It names no wave. */
export class WaveController {
  readonly #lists: ToolbarListsPrefs;
  readonly #composer = new ListComposer(new Set(LAYOUT_BUTTONS));
  readonly #store: WaveStore;
  readonly #marker: WaveMarker;
  readonly #waves: WaveFactory;
  readonly #logger: Logger;
  readonly #listeners = new Set<WaveListener>();
  #state: WaveState = { wave: null, backup: null };
  #shown: WaveId | null = null;
  #now: ToolbarLists = { before: [], after: [] };
  #written: ToolbarLists | null = null;
  #writing = false;
  #unfollow: (() => void) | null = null;

  /** @param dependencies - The collaborators of the controller. */
  constructor(dependencies: WaveDependencies) {
    this.#lists = new ToolbarListsPrefs(dependencies.prefs);
    this.#store = dependencies.store;
    this.#marker = dependencies.marker;
    this.#waves = dependencies.waves;
    this.#logger = dependencies.logger;
  }

  /**
   * Reads the lists and the stored choice, shows the wave they agree with and follows both lists.
   * Writes no preference.
   */
  public async start(): Promise<void> {
    this.#now = (await this.#lists.read()) ?? this.#now;
    this.#state = this.#store.read();
    const kept = this.#keptWave();
    if (this.#state.wave !== null && kept === null) {
      this.#state = { wave: null, backup: this.#state.backup };
      await this.#store.save(this.#state);
    }
    this.#shown = kept ?? this.#waves.matching(this.#now)?.id ?? null;
    this.#marker.apply(this.#shown);
    this.#unfollow = this.#lists.follow(() => void this.#changed());
  }

  /** Stops following the lists and removes the mark. */
  public stop(): void {
    this.#unfollow?.();
    this.#unfollow = null;
    this.#marker.remove();
  }

  /** @returns The chosen wave, or the wave the lists equal, or null. */
  public current(): WaveId | null {
    return this.#shown;
  }

  /**
   * @param id - The wave the user wants.
   * @returns Whether choosing it needs a confirmation: for a wave that replaces the user's lists, when they equal no
   *   wave and not Vivaldi's defaults; for the one that puts them back, when edits made after a wave would be lost.
   */
  public needsConfirmation(id: WaveId): boolean {
    const wave = this.#waves.byId(id);
    if (!wave.replacesUserLists) {
      return this.#losesEdits(wave);
    }
    return this.#waves.matching(this.#now) === null && !sameLists(this.#composer.layoutOf(this.#now), this.#composer.layoutOf(this.#waves.context.defaults));
  }

  /**
   * Writes the lists of a wave, after backing up the user's own, and records the choice. The wave
   * that leaves the lists to the user writes nothing over the user's own: chosen again it changes
   * nothing, and chosen first it only records the choice.
   *
   * @param id - The wave to choose.
   * @param choice - Whether the user confirmed.
   * @throws {Error} With a readable message when a confirmation is missing or the lists cannot be written.
   */
  public async choose(id: WaveId, choice: WaveChoice): Promise<void> {
    const wave = this.#waves.byId(id);
    if (!wave.replacesUserLists && this.#shown === id) {
      return;
    }
    if (this.needsConfirmation(id) && !choice.confirmed) {
      throw new Error('replacing the toolbar lists needs a confirmation');
    }
    if (this.#holdsOwnLists(wave)) {
      await this.#record(wave, null);
      return;
    }
    const backup = this.#backupFor(wave);
    const lists = this.#listsOf(wave, backup);
    if (backup !== this.#state.backup) {
      await this.#store.save({ wave: this.#state.wave, backup });
    }
    this.#write(lists);
    await this.#record(wave, backup);
  }

  /**
   * @param listener - Called with the new current wave when it changes after a choice or an edit.
   * @returns A function that removes the listener.
   */
  public onChange(listener: WaveListener): () => void {
    this.#listeners.add(listener);
    return () => void this.#listeners.delete(listener);
  }

  #losesEdits(wave: WaveStrategy): boolean {
    if (this.#shown === wave.id || this.#holdsOwnLists(wave)) {
      return false;
    }
    const written = wave.lists({ backup: this.#state.backup, defaults: this.#waves.context.defaults });
    if (sameLists(written, this.#now) || this.#composer.lacksAddressField(written, this.#now)) {
      return false;
    }
    const edited = this.#shown === null && this.#state.backup !== null && this.#waves.matching(this.#now) === null;
    return edited || this.#composer.losesButtons(written, this.#now);
  }

  /** Whether the lists are still the user's own, with no wave chosen before, and the wave leaves them alone. */
  #holdsOwnLists(wave: WaveStrategy): boolean {
    return !wave.replacesUserLists && this.#shown === null && this.#state.backup === null && this.#waves.matching(this.#now) === null;
  }

  #listsOf(wave: WaveStrategy, backup: ToolbarLists | null): ToolbarLists {
    const layout = wave.lists({ backup, defaults: this.#waves.context.defaults });
    const lists = wave.replacesUserLists ? this.#composer.compose(layout, this.#now) : layout;
    if (this.#composer.lacksAddressField(lists, this.#now)) {
      throw new Error('the address field would be lost');
    }
    return lists;
  }

  async #record(wave: WaveStrategy, backup: ToolbarLists | null): Promise<void> {
    this.#state = { wave: wave.id, backup };
    this.#shown = wave.id;
    await this.#store.save(this.#state);
    this.#marker.apply(wave.id);
    this.#tell();
  }

  #keptWave(): WaveId | null {
    const stored = this.#state.wave;
    if (stored === null) {
      return null;
    }
    const wave = this.#waves.byId(stored);
    return !wave.replacesUserLists || wave.matches(this.#now) ? stored : null;
  }

  #backupFor(wave: WaveStrategy): ToolbarLists | null {
    const holdsUserLists = !this.#shownWave()?.replacesUserLists;
    if (!wave.replacesUserLists || !holdsUserLists) {
      return this.#state.backup;
    }
    return this.#now;
  }

  #write(lists: ToolbarLists): void {
    this.#written = { before: [...lists.before], after: [...lists.after] };
    this.#writing = true;
    try {
      this.#lists.write(lists);
    } catch (error) {
      this.#written = null;
      this.#logger.error('the toolbar lists could not be written', error);
      throw new Error('the toolbar lists could not be written', { cause: error });
    } finally {
      this.#writing = false;
    }
    this.#now = this.#written ?? this.#now;
  }

  async #changed(): Promise<void> {
    if (this.#writing) {
      return;
    }
    const lists = await this.#lists.read();
    if (lists === null) {
      return;
    }
    this.#now = lists;
    if (this.#written === null || !sameLists(lists, this.#written)) {
      await this.#dropIfEdited();
    }
  }

  async #dropIfEdited(): Promise<void> {
    const chosen = this.#shownWave();
    if (!chosen?.replacesUserLists || chosen.matches(this.#now)) {
      return;
    }
    this.#state = { wave: null, backup: this.#state.backup };
    this.#shown = null;
    this.#marker.apply(null);
    this.#tell();
    await this.#store.save(this.#state);
  }

  #shownWave(): WaveStrategy | null {
    return this.#shown === null ? null : this.#waves.byId(this.#shown);
  }

  #tell(): void {
    this.#listeners.forEach((listener) => listener(this.#shown));
  }
}
