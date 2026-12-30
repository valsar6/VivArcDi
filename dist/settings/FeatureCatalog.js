import { FEATURE_TEXTS } from "./sections/FeatureTexts.js";
const words = (id) => {
  const text = id.replaceAll("-", " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
};
class FeatureCatalog {
  #payload;
  /**
   * The modules named in `config.json`, with the text that explains each.
   *
   * @param payload Loads `config.json` from the payload folder.
   */
  constructor(payload) {
    this.#payload = payload;
  }
  /**
   * @returns One entry per module of `config.json`, in file order.
   * @throws {Error} When `config.json` cannot be loaded.
   */
  async read() {
    const config = await this.#payload.json("config.json");
    return Object.entries(config.modules).map(([id, options]) => ({
      id,
      name: FEATURE_TEXTS[id]?.name ?? words(id),
      explanation: FEATURE_TEXTS[id]?.explanation ?? "",
      enabled: options.enabled === true
    }));
  }
}
export {
  FeatureCatalog
};
