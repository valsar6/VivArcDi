import type { Rect } from './addressPopups.js';

export type Gesture = string;

export interface StayedOpen {
  kind: string;
  rect: Rect | null;
  focus?: string;
}

export interface CloseOutcome {
  closed: boolean;
  gesture: Gesture | null;
  tried: Gesture[];
  stayed: StayedOpen | null;
}

export interface Attempt {
  gesture: Gesture;
  run: () => Promise<void>;
}

const UNKNOWN: StayedOpen = { kind: 'unknown', rect: null };
const DEFAULT_WHAT = 'after the close';

/**
 * Tries the gestures in order until the popup is gone. Never throws.
 *
 * @param attempts The gestures, in the order to try them.
 * @param gone Tells whether the popup is gone, after a gesture.
 * @param stayed Describes the popup that is still open.
 * @returns How it closed, or that it stayed open with every gesture tried.
 */
export async function closeBy(
  attempts: Attempt[],
  gone: () => Promise<boolean>,
  stayed: () => Promise<StayedOpen>,
): Promise<CloseOutcome> {
  const tried: Gesture[] = [];
  for (const attempt of attempts) {
    tried.push(attempt.gesture);
    await attempt.run().catch(() => undefined);
    if (await gone().catch(() => false)) {
      return { closed: true, gesture: attempt.gesture, tried, stayed: null };
    }
  }
  return { closed: false, gesture: null, tried, stayed: await stayed().catch(() => UNKNOWN) };
}

/**
 * @param outcome What a close did.
 * @returns One sentence that names the gesture that closed it, or the popup that stayed open and every gesture tried.
 */
export function describeClose(outcome: CloseOutcome): string {
  if (outcome.closed) {
    const before = outcome.tried.slice(0, -1);
    return `closed by ${outcome.gesture}${before.length > 0 ? ` after ${before.join(', ')}` : ''}`;
  }
  const { kind, rect, focus } = outcome.stayed ?? UNKNOWN;
  const focused = focus === undefined ? '' : `; the focus is on ${focus}`;
  return `still open: ${kind} at ${JSON.stringify(rect)} after ${outcome.tried.join(', ')}${focused}`;
}

/**
 * @param outcome What a close did.
 * @param what What was closed, for the message.
 * @throws {Error} When the popup stayed open, with its kind, its rectangle and the gestures tried.
 */
export function expectClosed(outcome: CloseOutcome, what = DEFAULT_WHAT): void {
  if (outcome.closed) {
    return;
  }
  throw new Error(`the popup would not close (${what}): ${describeClose(outcome)}`);
}
