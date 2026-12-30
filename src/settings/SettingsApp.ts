import type { Logger } from '../core/support/Logger.js';
import type { ExpectedSection, SettingsRegistry } from './SettingsRegistry.js';
import type { SettingsSection } from './SettingsSection.js';
import type { SettingsServices } from './SettingsServices.js';
import type { SettingsTabs } from './SettingsTabs.js';

export class SettingsApp {
  #document: Document;
  #tabs: SettingsTabs;
  #registry: SettingsRegistry;
  #services: SettingsServices;
  #logger: Logger;

  /**
   * Draws the sections of a registry in the tabs of the settings page.
   *
   * @param document The document of the page.
   * @param tabs The tabs that hold the sections.
   * @param registry The sections to draw.
   * @param services Passed to every section.
   */
  constructor(document: Document, tabs: SettingsTabs, registry: SettingsRegistry, services: SettingsServices) {
    this.#document = document;
    this.#tabs = tabs;
    this.#registry = registry;
    this.#services = services;
    this.#logger = services.logger.child('settings');
  }

  /**
   * Draws every registered section in its tab, in order; one that names no tab goes after the features. A section
   * that throws is logged and left out, and one that is still expected takes its place when it arrives.
   */
  public start(): void {
    const entries = this.#registry.entries();
    const [named, unnamed] = [entries.filter(({ tab }) => tab !== undefined), entries.filter(({ tab }) => tab === undefined)];
    for (const entry of [...named, ...unnamed]) {
      const block = 'arrives' in entry ? this.#keepPlace(entry) : this.#draw(entry);
      if (block !== null) {
        this.#tabs.place(entry.tab ?? 'features', block);
      }
    }
  }

  #keepPlace({ arrives }: ExpectedSection): HTMLElement {
    const place = this.#element('section');
    place.setAttribute('hidden', '');
    arrives.then(
      (section) => {
        const block = section === null ? null : this.#draw(section);
        if (block === null) {
          place.remove();
        } else {
          place.replaceWith(block);
        }
      },
      (error: unknown) => this.#logger.error('an expected section did not arrive', error),
    );
    return place;
  }

  #draw(section: SettingsSection): HTMLElement | null {
    const block = this.#element('section');
    block.setAttribute('id', section.id);
    const title = this.#element('h2', section.title, block);
    title.setAttribute('id', `${section.id}-title`);
    block.setAttribute('aria-labelledby', `${section.id}-title`);
    this.#element('p', section.description, block);
    try {
      section.render(this.#element('div', '', block), this.#services);
      return block;
    } catch (error) {
      this.#logger.error(`section "${section.id}" failed`, error);
      return null;
    }
  }

  #element(tag: string, text = '', parent?: HTMLElement): HTMLElement {
    const element = this.#document.createElement(tag);
    element.textContent = text;
    parent?.append(element);
    return element;
  }
}
