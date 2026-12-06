/**
 * @param where Which repetition failed, for example `entry 2 of 3`.
 * @param detail What was seen.
 * @returns An error that says the failure is a defect of the product, not a leftover of an earlier scenario, because
 *   the scenario ran with the cleanups of the lab in place.
 */
export function productDefect(where: string, detail: string): Error {
  return new Error(`product defect, not a scenario leftover: ${where}: ${detail}`);
}
