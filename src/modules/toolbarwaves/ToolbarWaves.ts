import { Module } from '../../core/boot/Module.js';
import type { ModuleContext } from '../../core/boot/Module.js';
import type { Logger } from '../../core/support/Logger.js';
import { COMPACT_WAVE_SELECTORS, CompactWaveMark } from './CompactWaveMark.js';
import { VIVALDI_DEFAULT_LISTS } from './ToolbarButtons.js';
import { ToolbarListsPrefs } from './ToolbarListsPrefs.js';
import { NO_WAVE, TOOLBAR_WAVES_OPTIONS } from './ToolbarWavesOptions.js';
import type { ToolbarWavesOptions } from './ToolbarWavesOptions.js';
import { WaveController } from './WaveController.js';
import { WaveDataMapper } from './WaveDataMapper.js';
import { WaveFactory } from './WaveFactory.js';
import { WaveMarker } from './WaveMarker.js';
import { WAVE_SERVICE_KEY } from './WaveService.js';
import type { WaveService } from './WaveService.js';
import { WaveStore } from './WaveStore.js';

const OFF_WARNING = 'the toolbar waves are off: Vivaldi has no writable toolbar lists';

export class ToolbarWaves extends Module<ToolbarWavesOptions> {
  public static override id = 'toolbar-waves';

  public static override options = TOOLBAR_WAVES_OPTIONS;

  #controller: WaveController | null = null;
  #compact: CompactWaveMark | null = null;

  /**
   * Lets the user pick a wave: a preset arrangement of Vivaldi's toolbar buttons above and below the
   * tab strip. Publishes the service `globalThis[Symbol.for('vivarcdi.waves')]` for the settings page
   * and marks the body with the chosen wave, and while the compact Breaking wave can show. Writes
   * no preference until a wave is chosen, unless the `wave` option names one and none is chosen yet. IF Vivaldi has no writable toolbar lists, THEN
   * one warning is logged and nothing starts.
   *
   * @param context What the module may use.
   */
  public override async start(context: ModuleContext<ToolbarWavesOptions>): Promise<void> {
    const { prefs, logger } = context;
    const lists = new ToolbarListsPrefs(prefs);
    if (!lists.usable || (await lists.read()) === null) {
      logger.warn(OFF_WARNING);
      return;
    }
    const waves = new WaveFactory(VIVALDI_DEFAULT_LISTS);
    const controller = new WaveController({ prefs, store: new WaveStore(context.storage), marker: new WaveMarker(context.document), waves, logger });
    await controller.start();
    this.#controller = controller;
    if (COMPACT_WAVE_SELECTORS.every((name) => context.selectors.has(name))) {
      this.#compact = new CompactWaveMark({ document: context.document, selectors: context.selectors });
      this.#compact.start();
    }
    await this.#chooseOption(controller, context.options, logger);
    const mapper = new WaveDataMapper();
    const service: WaveService = {
      waves: waves.all().map((wave) => mapper.toData(wave)),
      current: () => controller.current(),
      needsConfirmation: (id) => controller.needsConfirmation(id),
      choose: (id, choice) => controller.choose(id, choice),
      onChange: (listener) => controller.onChange(listener),
    };
    Reflect.set(globalThis, WAVE_SERVICE_KEY, service);
  }

  /**
   * Removes the service and the mark, and stops following the toolbar lists.
   */
  public override stop(): void {
    Reflect.deleteProperty(globalThis, WAVE_SERVICE_KEY);
    this.#controller?.stop();
    this.#controller = null;
    this.#compact?.stop();
    this.#compact = null;
  }

  async #chooseOption(controller: WaveController, options: ToolbarWavesOptions, logger: Logger): Promise<void> {
    if (options.wave === NO_WAVE || controller.current() !== null) {
      return;
    }
    try {
      await controller.choose(options.wave, { confirmed: false });
    } catch (error) {
      logger.warn('the wave of the option was not chosen', error);
    }
  }
}
