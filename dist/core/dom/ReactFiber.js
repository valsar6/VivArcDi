const FIBER_KEY = "__reactFiber";
class ReactFiber {
  /**
   * @param element An element of Vivaldi's interface.
   * @returns The fiber React keeps on the element, or null.
   */
  static of(element) {
    const key = Object.keys(element).find((name) => name.startsWith(FIBER_KEY));
    return element[key ?? ""] ?? null;
  }
}
export {
  ReactFiber
};
