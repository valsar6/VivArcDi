import { DomDocument, DomNode } from '../../core/dom.js';

export class LookBrowser extends DomNode {
  public override style = {
    setProperty: (name: string, value: string): Map<string, string> => this.properties.set(name, value),
    removeProperty: (name: string): boolean => this.properties.delete(name),
    getPropertyValue: (name: string): string => this.properties.get(name) ?? '',
  };
}

export class LookDocument extends DomDocument {
  public browser = new LookBrowser('div', this);
  public override browserElement: DomNode | null = this.browser;
}

/**
 * Puts an observer that does nothing in place of the one of the browser.
 *
 * @returns The function that takes it away.
 */
export function installObserver(): () => void {
  const globals = globalThis as unknown as Record<string, unknown>;
  globals['MutationObserver'] = class {
    public observe(): void {}
    public disconnect(): void {}
  };
  return (): void => void delete globals['MutationObserver'];
}
