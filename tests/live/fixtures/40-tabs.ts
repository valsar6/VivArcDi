const TAB_COUNT = 40;

/**
 * The long list of tabs of the spec 105 scenarios and the other scenarios that need a list that overflows:
 * 40 URLs, built once when the run loads this module. It is frozen: a scenario leaves it as it found it.
 */
export const LONG_LIST: readonly string[] = Object.freeze(Array.from({ length: TAB_COUNT }, (_, index) => `about:blank#tab-${index}`));
