interface Remote {
  type?: string;
  subtype?: string;
  value?: unknown;
  unserializableValue?: string;
}

const FALSY_NUMBERS = new Set(['NaN', '-0', '0n']);

/**
 * Throws when a `Runtime.evaluate` reply reports that the expression threw.
 *
 * @param reply The reply of the protocol call.
 * @throws {Error} With the description of the exception.
 */
export function throwIfThrown(reply: Record<string, unknown>): void {
  const thrown = reply['exceptionDetails'] as { exception?: { description?: string }; text?: string } | undefined;
  if (thrown !== undefined) {
    throw new Error(thrown.exception?.description ?? thrown.text ?? 'The expression threw');
  }
}

/**
 * Tells what `Boolean(value)` is for a value that `Runtime.evaluate` returned as a remote object, so the
 * page never has to copy it (a DOM node cannot be copied).
 *
 * @param remote The `result` of the reply.
 * @returns Whether the value is truthy.
 */
export function isRemoteTruthy(remote: unknown): boolean {
  const { type, subtype, value, unserializableValue } = (remote ?? {}) as Remote;
  if (type === 'object') {
    return subtype !== 'null';
  }
  if (type === 'function' || type === 'symbol') {
    return true;
  }
  if (unserializableValue !== undefined) {
    return !FALSY_NUMBERS.has(unserializableValue);
  }
  return Boolean(value);
}
