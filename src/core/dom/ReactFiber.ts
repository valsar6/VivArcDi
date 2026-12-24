/** The parts of a React fiber that VivArcDi reads. */
export interface Fiber {
  return?: Fiber | null;
  memoizedProps?: Record<string, unknown> | null;
  memoizedState?: unknown;
  stateNode?: unknown;
}

const FIBER_KEY = '__reactFiber';

export class ReactFiber {
  /**
   * @param element An element of Vivaldi's interface.
   * @returns The fiber React keeps on the element, or null.
   */
  public static of(element: Element): Fiber | null {
    const key = Object.keys(element).find((name) => name.startsWith(FIBER_KEY));
    return (element as unknown as Record<string, Fiber | undefined>)[key ?? ''] ?? null;
  }
}
