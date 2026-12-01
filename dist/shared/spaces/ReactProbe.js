const REACT_PROBE = "react-fiber";
const FIBER_KEY = "__reactFiber";
class ReactProbe {
  name = REACT_PROBE;
  expects = "a React fiber on the browser element or its children";
  #document;
  #selectors;
  /**
   * Checks that the interface is still built with React: the browser element or one of its direct
   * children carries a React fiber key. The deep shape of a workspace row only exists while the
   * popup is open, so a boot can only check that React is there at all.
   *
   * @param document The document of Vivaldi's browser window.
   * @param selectors Selectors of the running Vivaldi.
   */
  constructor(document, selectors) {
    this.#document = document;
    this.#selectors = selectors;
  }
  holds() {
    try {
      const element = this.#document.querySelector(this.#selectors.get("browser"));
      return element !== null && [element, ...Array.from(element.children)].some(ReactProbe.#carriesFiber);
    } catch {
      return false;
    }
  }
  static #carriesFiber(element) {
    return Object.keys(element).some((key) => key.startsWith(FIBER_KEY));
  }
}
function registerReactProbe(context) {
  context.shape.add(new ReactProbe(context.document, context.selectors));
}
export {
  REACT_PROBE,
  ReactProbe,
  registerReactProbe
};
