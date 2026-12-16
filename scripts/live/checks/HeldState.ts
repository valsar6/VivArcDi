import type { Driver } from '../Driver.js';
import type { SelectorState } from './SelectorStates.js';

export type Around = (driver: Driver, inside: () => Promise<void>) => Promise<void>;

/**
 * Turns a helper that sets up, runs a callback and cleans up into a state with a way in and a way out.
 *
 * @param around The helper; it must call `inside` once, while the interface is in the wanted state.
 * @returns A state whose `enter` returns inside the helper and whose `leave` lets the helper clean up.
 */
export function heldOpen(around: Around): Pick<SelectorState, 'enter' | 'leave'> {
  let release = (): void => undefined;
  let finished: Promise<void> = Promise.resolve();
  return {
    enter: (driver) =>
      new Promise<void>((entered, failed) => {
        finished = around(driver, () =>
          new Promise<void>((resume) => {
            release = resume;
            entered();
          }),
        );
        finished.then(() => failed(new Error('the state was never reached')), failed);
      }),
    leave: (): Promise<void> => {
      release();
      return finished;
    },
  };
}
