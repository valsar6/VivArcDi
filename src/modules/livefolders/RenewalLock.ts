/** Runs a job while holding the lock of a name; jobs under one name run one at a time. */
export type Lock = <T>(name: string, run: () => Promise<T>) => Promise<T>;

const queue = (): Lock => {
  let last: Promise<unknown> = Promise.resolve();
  return <T>(_name: string, run: () => Promise<T>): Promise<T> => {
    const next = last.then(run);
    last = next.catch(() => undefined);
    return next;
  };
};

/**
 * @param locks The `navigator.locks` of the window, which all windows of the profile share, if any.
 * @returns A lock on it; without it, a queue of the jobs of this window only.
 */
export const lockFor = (locks: LockManager | undefined): Lock =>
  locks === undefined ? queue() : <T>(name: string, run: () => Promise<T>): Promise<T> => locks.request(name, run);
