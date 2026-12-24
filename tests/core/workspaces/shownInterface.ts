import { ShownWorkspace } from '../../../src/core/workspaces/ShownWorkspace.js';
import type { Fiber } from '../../../src/core/dom/ReactFiber.js';

const FIBER_KEY = '__reactFiber$test';

export interface ShownInterface {
  reader: ShownWorkspace;
  /** Gives the component above the tab bar a new state. */
  show: (state: Record<string, unknown>) => void;
  /** Replaces the tab bar by a new element, with this fiber or none. */
  mount: (fiber: Fiber | null) => void;
  remove: () => void;
  mutate: () => void;
  frame: () => void;
  watching: () => boolean;
}

/** A tab bar element with fibers, and a reader over it whose observer and frames are run by hand. */
export function shownInterface(state: Record<string, unknown>): ShownInterface {
  const component = { state };
  const fiber: Fiber = { stateNode: {}, return: { stateNode: null, return: { stateNode: component, return: null } } };
  const elementOf = (of: Fiber | null): Element => (of === null ? {} : { [FIBER_KEY]: of }) as unknown as Element;
  let tabBar: Element | null = elementOf(fiber);
  let onMutation: (() => void) | null = null;
  const frames = new Map<number, () => void>();
  let handles = 0;
  const reader = new ShownWorkspace(
    { querySelector: (selector: string): Element | null => (selector === 'tabBar' ? tabBar : null), body: {} } as unknown as Document,
    { get: (name): string => name },
    {
      watch: (_target, onChange): (() => void) => {
        onMutation = onChange;
        return () => void (onMutation = null);
      },
      timing: {
        schedule: (run): number => (frames.set(++handles, run), handles),
        cancel: (handle): void => void frames.delete(handle as number),
      },
    },
  );
  return {
    reader,
    show: (next): void => void (component.state = next),
    mount: (of): void => void (tabBar = elementOf(of)),
    remove: (): void => void (tabBar = null),
    mutate: (): void => onMutation?.(),
    frame: (): void => {
      const due = [...frames.values()];
      frames.clear();
      due.forEach((run) => run());
    },
    watching: (): boolean => onMutation !== null,
  };
}
