import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { addLinkRow, LINK_ROW, openTodayTab, READ_LINK_ROOM, READ_TITLES, type TitleReading } from './titles.js';

const BADGE_ROOM = 24 + 6;

const scenario: Scenario = {
  name: 'today title keeps layout',
  spec: '073',
  run: async (driver) => {
    await openTodayTab(driver);
    await addLinkRow(driver);
    const reading = await driver.evaluate<TitleReading>(READ_TITLES);
    if (reading.overflow !== 'ellipsis' || reading.whiteSpace !== 'nowrap' || reading.hidden !== 'hidden') {
      throw new Error(`the Today title does not ellipsize: ${reading.overflow}, ${reading.whiteSpace}, ${reading.hidden}`);
    }
    await driver.hover(LINK_ROW);
    const room = await driver.evaluate<number | null>(READ_LINK_ROOM);
    if (room === null) {
      throw new Error('the hovered link row has no title');
    }
    if (room !== BADGE_ROOM) {
      throw new Error(`the hovered link row keeps ${room}px for the minus badge, expected ${BADGE_ROOM}px`);
    }
  },
};

export default scenario;
