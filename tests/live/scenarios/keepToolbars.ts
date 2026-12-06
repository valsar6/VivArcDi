import type { Driver } from '../../../scripts/live/Driver.js';
import type { Toolbars, ToolbarLists } from './toolbar.js';

export type ToolbarKeeper = Pick<Toolbars, 'read' | 'marker' | 'choose' | 'write' | 'restore'>;

const STILL_WATER = 'still-water';

async function putBack(keeper: ToolbarKeeper, wave: string | null, lists: ToolbarLists): Promise<void> {
  if (wave === null || wave === STILL_WATER) {
    await keeper.restore(lists);
    return;
  }
  await keeper.choose(wave);
  await keeper.write(lists);
}

/**
 * Runs a body that changes the wave and the toolbar lists, and puts both back as they were, whether the body
 * returns or throws. A failure of the restore never hides the error of the body.
 *
 * @param keeper Reads and writes the wave and the lists.
 * @param body What changes them.
 * @returns What the body returns.
 */
export async function keepingToolbars<T>(keeper: ToolbarKeeper, body: () => Promise<T>): Promise<T> {
  const wave = await keeper.marker();
  const lists = await keeper.read();
  try {
    return await body();
  } finally {
    await putBack(keeper, wave, lists).catch(() => undefined);
  }
}

/**
 * Waits for the address action group.
 *
 * @param driver The lab driver.
 * @param keeper Reads the lists and the wave for the message.
 * @param css Selector of the group.
 * @throws {Error} When the group never comes, with the lists read back and the wave.
 */
export async function waitForGroup(
  driver: Pick<Driver, 'waitForElement'>,
  keeper: Pick<ToolbarKeeper, 'read' | 'marker'>,
  css: string,
): Promise<void> {
  try {
    await driver.waitForElement(css);
  } catch (error) {
    const lists = await keeper.read().catch(() => null);
    const wave = await keeper.marker().catch(() => null);
    throw new Error(
      `the address action group is missing after the lists were written: lists ${JSON.stringify(lists)}, wave ${wave ?? 'none'}`,
      { cause: error },
    );
  }
}
