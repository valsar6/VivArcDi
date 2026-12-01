import type { ModuleContext } from '../../core/boot/Module.js';
import type { ShapeProbe } from '../../core/boot/ShapeGuards.js';
import type { SelectorCatalog } from '../../core/dom/SelectorCatalog.js';

/** The name the React probe registers under. */
export const REACT_PROBE = 'react-fiber';

const FIBER_KEY = '__reactFiber';

export class ReactProbe implements ShapeProbe {
  public readonly name = REACT_PROBE;
  public readonly expects = 'a React fiber on the browser element or its children';
  #document: Document;
  #selectors: Pick<SelectorCatalog, 'get'>;

  /**
   * Checks that the interface is still built with React: the browser element or one of its direct
   * children carries a React fiber key. The deep shape of a workspace row only exists while the
   * popup is open, so a boot can only check that React is there at all.
   *
   * @param document The document of Vivaldi's browser window.
   * @param selectors Selectors of the running Vivaldi.
   */
  constructor(document: Document, selectors: Pick<SelectorCatalog, 'get'>) {
    this.#document = document;
    this.#selectors = selectors;
  }

  public holds(): boolean {
    try {
      const element = this.#document.querySelector(this.#selectors.get('browser'));
      return element !== null && [element, ...Array.from(element.children)].some(ReactProbe.#carriesFiber);
    } catch {
      return false;
    }
  }

  static #carriesFiber(element: Element): boolean {
    return Object.keys(element).some((key) => key.startsWith(FIBER_KEY));
  }
}

/**
 * Registers the React probe with the boot of the window.
 *
 * @param context The parts of the module context the probe reads.
 */
export function registerReactProbe(context: Pick<ModuleContext, 'document' | 'selectors' | 'shape'>): void {
  context.shape.add(new ReactProbe(context.document, context.selectors));
}
