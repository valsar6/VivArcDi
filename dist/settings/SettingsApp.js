class SettingsApp {
  #nav;
  #main;
  #registry;
  #services;
  #logger;
  /**
   * Draws the navigation and the content of the settings page from a registry.
   *
   * @param nav Element that receives one link per section.
   * @param main Element that receives one block per section.
   * @param registry The sections to draw.
   * @param services Passed to every section.
   */
  constructor(nav, main, registry, services) {
    this.#nav = nav;
    this.#main = main;
    this.#registry = registry;
    this.#services = services;
    this.#logger = services.logger.child("settings");
  }
  /**
   * Draws every registered section in order; a section that throws is logged and left out.
   */
  start() {
    const drawn = this.#registry.sections().flatMap((section) => this.#draw(section));
    this.#nav.replaceChildren(...drawn.map((part) => part.link));
    this.#main.replaceChildren(...drawn.map((part) => part.block));
  }
  #draw(section) {
    const block = this.#block(section);
    try {
      section.render(this.#element("div", "", block), this.#services);
    } catch (error) {
      this.#logger.error(`section "${section.id}" failed`, error);
      return [];
    }
    const link = this.#element("a", section.title);
    link.setAttribute("href", `#${section.id}`);
    return [{ link, block }];
  }
  #block(section) {
    const block = this.#element("section");
    block.setAttribute("id", section.id);
    this.#element("h2", section.title, block);
    this.#element("p", section.description, block);
    return block;
  }
  #element(tag, text = "", parent) {
    const element = this.#main.ownerDocument.createElement(tag);
    element.textContent = text;
    parent?.append(element);
    return element;
  }
}
export {
  SettingsApp
};
