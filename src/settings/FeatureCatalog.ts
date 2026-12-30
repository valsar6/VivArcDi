import type { PayloadSource } from '../core/boot/ResourceLoader.js';
import type { Config } from '../core/boot/types.js';
import { FEATURE_TEXTS } from './sections/FeatureTexts.js';
import type { FeatureEntry, FeatureSource } from './sections/FeaturesSection.js';

const words = (id: string): string => {
  const text = id.replaceAll('-', ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
};

export class FeatureCatalog implements FeatureSource {
  #payload: PayloadSource;

  /**
   * The modules named in `config.json`, with the text that explains each.
   *
   * @param payload Loads `config.json` from the payload folder.
   */
  constructor(payload: PayloadSource) {
    this.#payload = payload;
  }

  /**
   * @returns One entry per module of `config.json`, in file order.
   * @throws {Error} When `config.json` cannot be loaded.
   */
  public async read(): Promise<readonly FeatureEntry[]> {
    const config = await this.#payload.json<Config>('config.json');
    return Object.entries(config.modules).map(([id, options]) => ({
      id,
      name: FEATURE_TEXTS[id]?.name ?? words(id),
      explanation: FEATURE_TEXTS[id]?.explanation ?? '',
      enabled: options.enabled === true,
    }));
  }
}
